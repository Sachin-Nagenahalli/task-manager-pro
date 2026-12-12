package com.taskmanager.task;

import com.taskmanager.dto.common.PageResponse;
import com.taskmanager.dto.label.LabelResponse;
import com.taskmanager.dto.task.BulkTaskUpdateRequest;
import com.taskmanager.dto.task.SubtaskDto;
import com.taskmanager.dto.task.TaskRequest;
import com.taskmanager.dto.task.TaskResponse;
import com.taskmanager.entity.Label;
import com.taskmanager.entity.Project;
import com.taskmanager.entity.Task;
import com.taskmanager.entity.TaskPriority;
import com.taskmanager.entity.TaskStatus;
import com.taskmanager.entity.User;
import com.taskmanager.exception.BadRequestException;
import com.taskmanager.exception.ResourceNotFoundException;
import com.taskmanager.mapper.EntityMapper;
import com.taskmanager.repository.LabelRepository;
import com.taskmanager.repository.ProjectRepository;
import com.taskmanager.repository.TaskRepository;
import com.taskmanager.repository.UserRepository;
import com.taskmanager.service.ActivityLogService;
import com.taskmanager.service.TaskService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TaskServiceTests {

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private LabelRepository labelRepository;

    @Mock
    private ActivityLogService activityLogService;

    private TaskService taskService;
    private User user;
    private Project project;
    private Label label;

    @BeforeEach
    void setUp() {
        taskService = new TaskService(
                taskRepository,
                userRepository,
                projectRepository,
                labelRepository,
                activityLogService,
                new EntityMapper()
        );

        user = new User();
        user.setId(1L);
        user.setName("Alex Morgan");
        user.setEmail("alex@example.com");

        project = new Project();
        project.setId(10L);
        project.setUser(user);
        project.setName("Backend Launch");
        project.setColor("#6366f1");

        label = new Label();
        label.setId(20L);
        label.setUser(user);
        label.setName("Urgent");
        label.setColor("#ef4444");
    }

    @Test
    @SuppressWarnings("unchecked")
    void getTasksClampsPaginationAppliesSortAndMapsPageResponse() {
        Task task = new Task();
        task.setId(100L);
        task.setUser(user);
        task.setTitle("Prepare release");
        task.setStatus(TaskStatus.IN_PROGRESS);
        task.setPriority(TaskPriority.HIGH);
        task.setDueDate(LocalDate.now().minusDays(1));
        task.setPosition(2);

        Page<Task> pageResult = new PageImpl<>(List.of(task), PageRequest.of(0, 200, Sort.by(Sort.Direction.ASC, "dueDate")), 1);
        when(taskRepository.findAll(any(Specification.class), any(Pageable.class))).thenReturn(pageResult);

        PageResponse<TaskResponse> response = taskService.getTasks(
                1L,
                "release",
                TaskStatus.IN_PROGRESS,
                TaskPriority.HIGH,
                10L,
                20L,
                "overdue",
                LocalDate.now().minusDays(7),
                LocalDate.now(),
                "dueDate",
                "asc",
                -2,
                500
        );

        ArgumentCaptor<Pageable> pageableCaptor = ArgumentCaptor.forClass(Pageable.class);
        verify(taskRepository).findAll(any(Specification.class), pageableCaptor.capture());

        Pageable captured = pageableCaptor.getValue();
        assertThat(captured.getPageNumber()).isEqualTo(0);
        assertThat(captured.getPageSize()).isEqualTo(200);
        assertThat(captured.getSort()).isEqualTo(Sort.by(Sort.Direction.ASC, "dueDate"));

        assertThat(response.content()).hasSize(1);
        assertThat(response.content().getFirst().id()).isEqualTo(100L);
        assertThat(response.content().getFirst().overdue()).isTrue();
        assertThat(response.totalElements()).isEqualTo(1);
        assertThat(response.last()).isTrue();
    }

    @Test
    @SuppressWarnings("unchecked")
    void getTasksThrowsBadRequestWhenDueFilterIsInvalid() {
        assertThatThrownBy(() -> taskService.getTasks(
                1L, null, null, null, null, null, "someday", null, null, "createdAt", "desc", 0, 20
        ))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Invalid dueFilter");

        verify(taskRepository, never()).findAll(any(Specification.class), any(Pageable.class));
    }

    @Test
    void getTaskByIdReturnsTaskWhenOwnedAndThrowsWhenMissing() {
        Task task = new Task();
        task.setId(5L);
        task.setUser(user);
        task.setTitle("Owned task");

        when(taskRepository.findByIdAndUserId(5L, 1L)).thenReturn(Optional.of(task));
        when(taskRepository.findByIdAndUserId(99L, 1L)).thenReturn(Optional.empty());

        TaskResponse found = taskService.getTaskById(1L, 5L);
        assertThat(found.id()).isEqualTo(5L);
        assertThat(found.title()).isEqualTo("Owned task");

        assertThatThrownBy(() -> taskService.getTaskById(1L, 99L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Task not found.");
    }

    @Test
    void createTaskAppliesFieldsRelationsAndLogsActivity() {
        TaskRequest request = new TaskRequest(
                "  Write integration tests  ",
                "  Cover all task endpoints  ",
                TaskStatus.COMPLETED,
                TaskPriority.URGENT,
                LocalDate.now().plusDays(2),
                LocalTime.of(14, 30),
                10L,
                List.of(20L, 20L),
                List.of(
                        new SubtaskDto(null, "  Service tests  ", true, null),
                        new SubtaskDto(null, "   ", false, null),
                        new SubtaskDto(null, "Controller tests", false, 5)
                ),
                3
        );

        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(projectRepository.findByIdAndUserId(10L, 1L)).thenReturn(Optional.of(project));
        when(labelRepository.findByIdAndUserId(20L, 1L)).thenReturn(Optional.of(label));
        when(taskRepository.save(any(Task.class))).thenAnswer(inv -> {
            Task t = inv.getArgument(0);
            t.setId(55L);
            return t;
        });

        TaskResponse response = taskService.createTask(1L, request);

        assertThat(response.id()).isEqualTo(55L);
        assertThat(response.title()).isEqualTo("Write integration tests");
        assertThat(response.description()).isEqualTo("Cover all task endpoints");
        assertThat(response.status()).isEqualTo(TaskStatus.COMPLETED);
        assertThat(response.priority()).isEqualTo(TaskPriority.URGENT);
        assertThat(response.completedAt()).isNotNull();
        assertThat(response.position()).isEqualTo(3);
        assertThat(response.projectId()).isEqualTo(10L);
        assertThat(response.projectName()).isEqualTo("Backend Launch");
        assertThat(response.labels()).extracting(LabelResponse::id).containsExactly(20L);
        assertThat(response.subtasks()).hasSize(2);
        assertThat(response.subtasks().get(0).title()).isEqualTo("Service tests");
        assertThat(response.subtasks().get(0).position()).isEqualTo(0);
        assertThat(response.subtasks().get(1).position()).isEqualTo(5);

        verify(activityLogService).record(eq(user), eq("TASK"), eq(55L), eq("CREATED"), eq("Created task \"Write integration tests\""));
    }

    @Test
    void updateTaskUpdatesFieldsClearsCompletedAtWhenReopenedAndLogsActivity() {
        Task existing = new Task();
        existing.setId(42L);
        existing.setUser(user);
        existing.setTitle("Old title");
        existing.setStatus(TaskStatus.COMPLETED);
        existing.setCompletedAt(Instant.now());

        TaskRequest request = new TaskRequest(
                "New title",
                null,
                TaskStatus.IN_PROGRESS,
                TaskPriority.LOW,
                null,
                null,
                null,
                null,
                null,
                1
        );

        when(taskRepository.findByIdAndUserId(42L, 1L)).thenReturn(Optional.of(existing));
        when(taskRepository.save(existing)).thenReturn(existing);

        TaskResponse response = taskService.updateTask(1L, 42L, request);

        assertThat(response.title()).isEqualTo("New title");
        assertThat(response.status()).isEqualTo(TaskStatus.IN_PROGRESS);
        assertThat(response.priority()).isEqualTo(TaskPriority.LOW);
        assertThat(response.completedAt()).isNull();
        assertThat(response.projectId()).isNull();
        verify(activityLogService).record(eq(user), eq("TASK"), eq(42L), eq("UPDATED"), eq("Updated task \"New title\""));
    }

    @Test
    void toggleCompleteTogglesBetweenTodoAndCompleted() {
        Task task = new Task();
        task.setId(7L);
        task.setUser(user);
        task.setTitle("Toggle me");
        task.setStatus(TaskStatus.TODO);

        when(taskRepository.findByIdAndUserId(7L, 1L)).thenReturn(Optional.of(task));
        when(taskRepository.save(task)).thenReturn(task);

        TaskResponse completed = taskService.toggleComplete(1L, 7L);
        assertThat(completed.status()).isEqualTo(TaskStatus.COMPLETED);
        assertThat(completed.completedAt()).isNotNull();
        verify(activityLogService).record(eq(user), eq("TASK"), eq(7L), eq("COMPLETED"), eq("Completed task \"Toggle me\""));

        TaskResponse reopened = taskService.toggleComplete(1L, 7L);
        assertThat(reopened.status()).isEqualTo(TaskStatus.TODO);
        assertThat(reopened.completedAt()).isNull();
        verify(activityLogService).record(eq(user), eq("TASK"), eq(7L), eq("REOPENED"), eq("Reopened task \"Toggle me\""));
    }

    @Test
    void updateTaskStatusUpdatesStatusPositionCompletedAtAndActivityLog() {
        Task task = new Task();
        task.setId(15L);
        task.setUser(user);
        task.setTitle("Kanban card");
        task.setStatus(TaskStatus.TODO);
        task.setPosition(0);

        when(taskRepository.findByIdAndUserId(15L, 1L)).thenReturn(Optional.of(task));
        when(taskRepository.save(task)).thenReturn(task);

        TaskResponse toCompleted = taskService.updateTaskStatus(1L, 15L, TaskStatus.COMPLETED, 4);
        assertThat(toCompleted.status()).isEqualTo(TaskStatus.COMPLETED);
        assertThat(toCompleted.position()).isEqualTo(4);
        assertThat(toCompleted.completedAt()).isNotNull();
        verify(activityLogService).record(
                eq(user), eq("TASK"), eq(15L), eq("COMPLETED"),
                eq("Updated status of task \"Kanban card\" to COMPLETED")
        );

        TaskResponse reopened = taskService.updateTaskStatus(1L, 15L, TaskStatus.IN_PROGRESS, null);
        assertThat(reopened.status()).isEqualTo(TaskStatus.IN_PROGRESS);
        assertThat(reopened.position()).isEqualTo(4);
        assertThat(reopened.completedAt()).isNull();
        verify(activityLogService).record(
                eq(user), eq("TASK"), eq(15L), eq("REOPENED"),
                eq("Updated status of task \"Kanban card\" to IN_PROGRESS")
        );

        TaskResponse movedToReview = taskService.updateTaskStatus(1L, 15L, TaskStatus.REVIEW, 2);
        assertThat(movedToReview.status()).isEqualTo(TaskStatus.REVIEW);
        assertThat(movedToReview.position()).isEqualTo(2);
        verify(activityLogService).record(
                eq(user), eq("TASK"), eq(15L), eq("STATUS_UPDATED"),
                eq("Updated status of task \"Kanban card\" to REVIEW")
        );
    }

    @Test
    void updateTaskStatusValidatesInputAndOwnership() {
        assertThatThrownBy(() -> taskService.updateTaskStatus(1L, 15L, null, 1))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("Task status is required.");

        when(taskRepository.findByIdAndUserId(999L, 1L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> taskService.updateTaskStatus(1L, 999L, TaskStatus.COMPLETED, 1))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void bulkUpdateUpdatesTasksAndSupportsClearProject() {
        Task first = new Task();
        first.setId(1L);
        first.setUser(user);
        first.setTitle("First");
        first.setProject(project);
        first.setStatus(TaskStatus.TODO);
        first.setPriority(TaskPriority.LOW);

        Task second = new Task();
        second.setId(2L);
        second.setUser(user);
        second.setTitle("Second");
        second.setProject(project);
        second.setStatus(TaskStatus.IN_PROGRESS);
        second.setPriority(TaskPriority.MEDIUM);

        when(taskRepository.findByIdAndUserId(1L, 1L)).thenReturn(Optional.of(first));
        when(taskRepository.findByIdAndUserId(2L, 1L)).thenReturn(Optional.of(second));
        when(taskRepository.save(any(Task.class))).thenAnswer(inv -> inv.getArgument(0));

        BulkTaskUpdateRequest request = new BulkTaskUpdateRequest(
                List.of(1L, 2L),
                TaskStatus.COMPLETED,
                TaskPriority.HIGH,
                null,
                true
        );

        List<TaskResponse> responses = taskService.bulkUpdate(1L, request);

        assertThat(responses).hasSize(2);
        assertThat(responses).allSatisfy(resp -> {
            assertThat(resp.status()).isEqualTo(TaskStatus.COMPLETED);
            assertThat(resp.priority()).isEqualTo(TaskPriority.HIGH);
            assertThat(resp.projectId()).isNull();
            assertThat(resp.completedAt()).isNotNull();
        });
    }

    @Test
    void deleteTaskDeletesOwnedTaskAndLogsActivity() {
        Task task = new Task();
        task.setId(33L);
        task.setUser(user);
        task.setTitle("Delete me");

        when(taskRepository.findByIdAndUserId(33L, 1L)).thenReturn(Optional.of(task));

        taskService.deleteTask(1L, 33L);

        verify(taskRepository).delete(task);
        verify(activityLogService).record(eq(user), eq("TASK"), eq(33L), eq("DELETED"), eq("Deleted task \"Delete me\""));
    }

    @Test
    void deleteTaskThrowsWhenNotFoundOrForeign() {
        when(taskRepository.findByIdAndUserId(33L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> taskService.deleteTask(1L, 33L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Task not found.");

        verify(taskRepository, never()).delete(any(Task.class));
    }
}
