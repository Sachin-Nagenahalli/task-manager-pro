package com.taskmanager.project;

import com.taskmanager.dto.project.ProjectRequest;
import com.taskmanager.dto.project.ProjectResponse;
import com.taskmanager.entity.Project;
import com.taskmanager.entity.Task;
import com.taskmanager.entity.TaskStatus;
import com.taskmanager.entity.User;
import com.taskmanager.exception.ResourceNotFoundException;
import com.taskmanager.mapper.EntityMapper;
import com.taskmanager.repository.ProjectRepository;
import com.taskmanager.repository.TaskRepository;
import com.taskmanager.repository.UserRepository;
import com.taskmanager.service.ActivityLogService;
import com.taskmanager.service.ProjectService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProjectServiceTests {

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ActivityLogService activityLogService;

    private ProjectService projectService;
    private User user;

    @BeforeEach
    void setUp() {
        projectService = new ProjectService(
                projectRepository,
                taskRepository,
                userRepository,
                activityLogService,
                new EntityMapper()
        );
        user = new User();
        user.setId(1L);
        user.setName("Alex Morgan");
        user.setEmail("alex@example.com");
    }

    @Test
    void getProjectsReturnsProjectsWithTaskProgress() {
        Project p1 = buildProject(10L, "Platform Rewrite", "#3b82f6", false);
        Project p2 = buildProject(11L, "Mobile App", "#10b981", true);

        when(projectRepository.findByUserIdOrderByCreatedAtDesc(1L)).thenReturn(List.of(p1, p2));
        when(taskRepository.countByProjectId(10L)).thenReturn(3L);
        when(taskRepository.countByProjectIdAndStatus(10L, TaskStatus.COMPLETED)).thenReturn(2L);
        when(taskRepository.countByProjectId(11L)).thenReturn(0L);
        when(taskRepository.countByProjectIdAndStatus(11L, TaskStatus.COMPLETED)).thenReturn(0L);

        List<ProjectResponse> responses = projectService.getProjects(1L);

        assertThat(responses).hasSize(2);
        assertThat(responses.get(0).id()).isEqualTo(10L);
        assertThat(responses.get(0).totalTasks()).isEqualTo(3L);
        assertThat(responses.get(0).completedTasks()).isEqualTo(2L);
        assertThat(responses.get(0).progressPercentage()).isEqualTo(67);
        assertThat(responses.get(1).id()).isEqualTo(11L);
        assertThat(responses.get(1).archived()).isTrue();
        assertThat(responses.get(1).progressPercentage()).isEqualTo(0);
    }

    @Test
    void getProjectByIdReturnsOwnedProjectWithProgress() {
        Project project = buildProject(10L, "Q4 Launch", "#6366f1", false);
        when(projectRepository.findByIdAndUserId(10L, 1L)).thenReturn(Optional.of(project));
        when(taskRepository.countByProjectId(10L)).thenReturn(4L);
        when(taskRepository.countByProjectIdAndStatus(10L, TaskStatus.COMPLETED)).thenReturn(1L);

        ProjectResponse response = projectService.getProjectById(1L, 10L);

        assertThat(response.id()).isEqualTo(10L);
        assertThat(response.name()).isEqualTo("Q4 Launch");
        assertThat(response.totalTasks()).isEqualTo(4L);
        assertThat(response.completedTasks()).isEqualTo(1L);
        assertThat(response.progressPercentage()).isEqualTo(25);
    }

    @Test
    void getProjectByIdThrowsWhenMissingOrNotOwned() {
        when(projectRepository.findByIdAndUserId(99L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> projectService.getProjectById(1L, 99L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Project not found.");
    }

    @Test
    void createProjectTrimsFieldsAppliesDefaultColorAndLogsActivity() {
        LocalDate deadline = LocalDate.now().plusDays(14);
        ProjectRequest request = new ProjectRequest("  New Roadmap  ", "  Core milestones  ", "   ", deadline, null);

        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(projectRepository.save(any(Project.class))).thenAnswer(invocation -> {
            Project saved = invocation.getArgument(0);
            saved.setId(25L);
            return saved;
        });
        when(taskRepository.countByProjectId(25L)).thenReturn(0L);
        when(taskRepository.countByProjectIdAndStatus(25L, TaskStatus.COMPLETED)).thenReturn(0L);

        ProjectResponse response = projectService.createProject(1L, request);

        ArgumentCaptor<Project> captor = ArgumentCaptor.forClass(Project.class);
        verify(projectRepository).save(captor.capture());
        Project saved = captor.getValue();
        assertThat(saved.getName()).isEqualTo("New Roadmap");
        assertThat(saved.getDescription()).isEqualTo("Core milestones");
        assertThat(saved.getColor()).isEqualTo("#6366f1");
        assertThat(saved.getDeadline()).isEqualTo(deadline);
        assertThat(saved.isArchived()).isFalse();

        verify(activityLogService).record(eq(user), eq("PROJECT"), eq(25L), eq("CREATED"), any());
        assertThat(response.id()).isEqualTo(25L);
        assertThat(response.color()).isEqualTo("#6366f1");
    }

    @Test
    void createProjectThrowsWhenUserMissing() {
        when(userRepository.findById(1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> projectService.createProject(1L, new ProjectRequest("Test", null, "#123456", null, false)))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("User not found.");

        verify(projectRepository, never()).save(any());
    }

    @Test
    void updateProjectUpdatesFieldsLogsActivityAndReturnsProgress() {
        Project existing = buildProject(10L, "Old Name", "#6366f1", false);
        LocalDate newDeadline = LocalDate.now().plusDays(30);
        ProjectRequest request = new ProjectRequest("  Updated Name  ", "  New Desc  ", "#ef4444", newDeadline, true);

        when(projectRepository.findByIdAndUserId(10L, 1L)).thenReturn(Optional.of(existing));
        when(projectRepository.save(existing)).thenReturn(existing);
        when(taskRepository.countByProjectId(10L)).thenReturn(2L);
        when(taskRepository.countByProjectIdAndStatus(10L, TaskStatus.COMPLETED)).thenReturn(2L);

        ProjectResponse response = projectService.updateProject(1L, 10L, request);

        assertThat(existing.getName()).isEqualTo("Updated Name");
        assertThat(existing.getDescription()).isEqualTo("New Desc");
        assertThat(existing.getColor()).isEqualTo("#ef4444");
        assertThat(existing.getDeadline()).isEqualTo(newDeadline);
        assertThat(existing.isArchived()).isTrue();
        verify(activityLogService).record(eq(user), eq("PROJECT"), eq(10L), eq("UPDATED"), any());
        assertThat(response.progressPercentage()).isEqualTo(100);
    }

    @Test
    void updateProjectThrowsWhenMissingOrNotOwned() {
        when(projectRepository.findByIdAndUserId(99L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> projectService.updateProject(1L, 99L, new ProjectRequest("Name", null, null, null, null)))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Project not found.");

        verify(projectRepository, never()).save(any());
        verify(activityLogService, never()).record(any(), any(), anyLong(), any(), any());
    }

    @Test
    void deleteProjectDetachesTasksDeletesProjectAndLogsActivity() {
        Project project = buildProject(10L, "To Delete", "#6366f1", false);
        Task t1 = new Task();
        t1.setId(100L);
        t1.setProject(project);
        Task t2 = new Task();
        t2.setId(101L);
        t2.setProject(project);

        when(projectRepository.findByIdAndUserId(10L, 1L)).thenReturn(Optional.of(project));
        when(taskRepository.findByUserIdAndProjectIdOrderByPositionAscCreatedAtDesc(1L, 10L))
                .thenReturn(List.of(t1, t2));

        projectService.deleteProject(1L, 10L);

        assertThat(t1.getProject()).isNull();
        assertThat(t2.getProject()).isNull();
        verify(taskRepository).saveAll(List.of(t1, t2));
        verify(projectRepository).delete(project);
        verify(activityLogService).record(eq(user), eq("PROJECT"), eq(10L), eq("DELETED"), any());
    }

    @Test
    void deleteProjectWithoutTasksDeletesProjectAndLogsActivity() {
        Project project = buildProject(10L, "Empty Project", "#6366f1", false);
        when(projectRepository.findByIdAndUserId(10L, 1L)).thenReturn(Optional.of(project));
        when(taskRepository.findByUserIdAndProjectIdOrderByPositionAscCreatedAtDesc(1L, 10L))
                .thenReturn(List.of());

        projectService.deleteProject(1L, 10L);

        verify(taskRepository, never()).saveAll(any());
        verify(projectRepository).delete(project);
        verify(activityLogService).record(eq(user), eq("PROJECT"), eq(10L), eq("DELETED"), any());
    }

    @Test
    void deleteProjectThrowsWhenMissingOrNotOwned() {
        when(projectRepository.findByIdAndUserId(10L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> projectService.deleteProject(1L, 10L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Project not found.");

        verify(projectRepository, never()).delete(any());
    }

    private Project buildProject(Long id, String name, String color, boolean archived) {
        Project project = new Project();
        project.setId(id);
        project.setUser(user);
        project.setName(name);
        project.setColor(color);
        project.setArchived(archived);
        return project;
    }
}
