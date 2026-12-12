package com.taskmanager.task;

import com.taskmanager.dto.task.BulkTaskUpdateRequest;
import com.taskmanager.dto.task.SubtaskDto;
import com.taskmanager.dto.task.TaskRequest;
import com.taskmanager.dto.task.TaskStatusUpdateRequest;
import com.taskmanager.entity.Label;
import com.taskmanager.entity.Project;
import com.taskmanager.entity.Task;
import com.taskmanager.entity.TaskLabel;
import com.taskmanager.entity.TaskPriority;
import com.taskmanager.entity.TaskStatus;
import com.taskmanager.entity.User;
import com.taskmanager.repository.LabelRepository;
import com.taskmanager.repository.ProjectRepository;
import com.taskmanager.repository.TaskRepository;
import com.taskmanager.repository.UserRepository;
import com.taskmanager.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class TaskControllerTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private LabelRepository labelRepository;

    @Autowired
    private TaskRepository taskRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private User primaryUser;
    private User otherUser;
    private String primaryToken;
    private Project project;
    private Label backendLabel;
    private Label urgentLabel;

    @BeforeEach
    void setUp() {
        primaryUser = createUser("Primary User");
        otherUser = createUser("Other User");
        primaryToken = jwtService.generateAccessToken(primaryUser.getId(), primaryUser.getEmail());

        project = createProject(primaryUser, "Core API", "#6366f1");
        backendLabel = createLabel(primaryUser, "Backend", "#10b981");
        urgentLabel = createLabel(primaryUser, "Urgent", "#ef4444");
    }

    @Test
    void tasksEndpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/tasks"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void createTaskCreatesTaskWithRelationsAndValidatesPayload() throws Exception {
        TaskRequest request = new TaskRequest(
                "Ship Task Controller",
                "Implement REST endpoints and tests",
                TaskStatus.IN_PROGRESS,
                TaskPriority.HIGH,
                LocalDate.now().plusDays(1),
                LocalTime.of(15, 0),
                project.getId(),
                List.of(backendLabel.getId(), urgentLabel.getId()),
                List.of(
                        new SubtaskDto(null, "Add DTO", true, 0),
                        new SubtaskDto(null, "Add Controller", false, 1)
                ),
                2
        );

        mockMvc.perform(post("/api/v1/tasks")
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(notNullValue()))
                .andExpect(jsonPath("$.title").value("Ship Task Controller"))
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.priority").value("HIGH"))
                .andExpect(jsonPath("$.position").value(2))
                .andExpect(jsonPath("$.projectId").value(project.getId()))
                .andExpect(jsonPath("$.projectName").value("Core API"))
                .andExpect(jsonPath("$.labels", hasSize(2)))
                .andExpect(jsonPath("$.subtasks", hasSize(2)))
                .andExpect(jsonPath("$.overdue").value(false));

        TaskRequest invalidRequest = new TaskRequest(
                "   ",
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null
        );

        mockMvc.perform(post("/api/v1/tasks")
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidRequest)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.title").exists());
    }

    @Test
    void getTaskByIdReturnsOwnedAndRejectsForeignOrMissing() throws Exception {
        Task ownTask = createTask(primaryUser, "Own task", null, TaskStatus.TODO, TaskPriority.MEDIUM, null, 0, null);
        Task foreignTask = createTask(otherUser, "Foreign task", null, TaskStatus.TODO, TaskPriority.MEDIUM, null, 0, null);

        mockMvc.perform(get("/api/v1/tasks/{id}", ownTask.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(ownTask.getId()))
                .andExpect(jsonPath("$.title").value("Own task"));

        mockMvc.perform(get("/api/v1/tasks/{id}", foreignTask.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        mockMvc.perform(get("/api/v1/tasks/{id}", 999999L)
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void getTasksSupportsSearchFiltersDueFiltersDateRangeSortingAndPagination() throws Exception {
        LocalDate today = LocalDate.now();
        createTask(primaryUser, "Inbox open item", "Uncategorized note", TaskStatus.TODO, TaskPriority.MEDIUM, null, 1, null);
        createTask(primaryUser, "Inbox completed item", null, TaskStatus.COMPLETED, TaskPriority.LOW, null, 2, null);
        createTask(primaryUser, "Overdue bug", "Fix urgently", TaskStatus.IN_PROGRESS, TaskPriority.URGENT, today.minusDays(2), 3, project, backendLabel);
        createTask(primaryUser, "Today standup", "Sync team", TaskStatus.TODO, TaskPriority.HIGH, today, 0, project, urgentLabel);
        createTask(primaryUser, "Upcoming demo", "Prepare slides", TaskStatus.REVIEW, TaskPriority.HIGH, today.plusDays(3), 4, project);
        createTask(otherUser, "Foreign user task", "Should never appear", TaskStatus.TODO, TaskPriority.URGENT, today, 0, null);

        // dueFilter=inbox -> only project == null and status != COMPLETED
        mockMvc.perform(get("/api/v1/tasks")
                        .header("Authorization", "Bearer " + primaryToken)
                        .param("dueFilter", "inbox"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].title").value("Inbox open item"));

        // dueFilter=overdue
        mockMvc.perform(get("/api/v1/tasks")
                        .header("Authorization", "Bearer " + primaryToken)
                        .param("dueFilter", "overdue"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].title").value("Overdue bug"))
                .andExpect(jsonPath("$.content[0].overdue").value(true));

        // dueFilter=today
        mockMvc.perform(get("/api/v1/tasks")
                        .header("Authorization", "Bearer " + primaryToken)
                        .param("dueFilter", "today"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].title").value("Today standup"));

        // dueFilter=upcoming -> today and future non-completed
        mockMvc.perform(get("/api/v1/tasks")
                        .header("Authorization", "Bearer " + primaryToken)
                        .param("dueFilter", "upcoming"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(2)))
                .andExpect(jsonPath("$.content[*].title", containsInAnyOrder("Today standup", "Upcoming demo")));

        // search + labelId + projectId + status + priority
        mockMvc.perform(get("/api/v1/tasks")
                        .header("Authorization", "Bearer " + primaryToken)
                        .param("search", "urgently")
                        .param("status", "IN_PROGRESS")
                        .param("priority", "URGENT")
                        .param("projectId", String.valueOf(project.getId()))
                        .param("labelId", String.valueOf(backendLabel.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].title").value("Overdue bug"));

        // startDate & endDate + sortBy=position&sortDir=asc + pagination
        mockMvc.perform(get("/api/v1/tasks")
                        .header("Authorization", "Bearer " + primaryToken)
                        .param("startDate", today.minusDays(2).toString())
                        .param("endDate", today.plusDays(3).toString())
                        .param("sortBy", "position")
                        .param("sortDir", "asc")
                        .param("page", "0")
                        .param("size", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(2)))
                .andExpect(jsonPath("$.content[*].title", contains("Today standup", "Overdue bug")))
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(2))
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.last").value(false));

        // invalid dueFilter -> 400
        mockMvc.perform(get("/api/v1/tasks")
                        .header("Authorization", "Bearer " + primaryToken)
                        .param("dueFilter", "invalid_filter"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void updateTaskUpdatesOwnedTaskAndRejectsForeignTask() throws Exception {
        Task ownTask = createTask(primaryUser, "Initial title", "Old desc", TaskStatus.TODO, TaskPriority.LOW, null, 0, null);
        Task foreignTask = createTask(otherUser, "Foreign", null, TaskStatus.TODO, TaskPriority.LOW, null, 0, null);

        TaskRequest updateRequest = new TaskRequest(
                "Updated title",
                "Updated desc",
                TaskStatus.REVIEW,
                TaskPriority.URGENT,
                LocalDate.now().plusDays(5),
                null,
                project.getId(),
                List.of(urgentLabel.getId()),
                List.of(new SubtaskDto(null, "Check PR", false, 0)),
                9
        );

        mockMvc.perform(put("/api/v1/tasks/{id}", ownTask.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Updated title"))
                .andExpect(jsonPath("$.description").value("Updated desc"))
                .andExpect(jsonPath("$.status").value("REVIEW"))
                .andExpect(jsonPath("$.priority").value("URGENT"))
                .andExpect(jsonPath("$.projectId").value(project.getId()))
                .andExpect(jsonPath("$.labels", hasSize(1)))
                .andExpect(jsonPath("$.subtasks", hasSize(1)))
                .andExpect(jsonPath("$.position").value(9));

        mockMvc.perform(put("/api/v1/tasks/{id}", foreignTask.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateRequest)))
                .andExpect(status().isNotFound());
    }

    @Test
    void toggleCompleteTogglesStatusAndCompletedAt() throws Exception {
        Task task = createTask(primaryUser, "Toggle task", null, TaskStatus.TODO, TaskPriority.MEDIUM, null, 0, null);

        mockMvc.perform(patch("/api/v1/tasks/{id}/toggle", task.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.completedAt").value(notNullValue()));

        mockMvc.perform(patch("/api/v1/tasks/{id}/toggle", task.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("TODO"))
                .andExpect(jsonPath("$.completedAt").value(nullValue()));
    }

    @Test
    void updateTaskStatusUpdatesStatusPositionCompletedAtAndValidatesInput() throws Exception {
        Task task = createTask(primaryUser, "Kanban task", null, TaskStatus.TODO, TaskPriority.MEDIUM, null, 1, project);
        Task foreignTask = createTask(otherUser, "Foreign kanban", null, TaskStatus.TODO, TaskPriority.MEDIUM, null, 0, null);

        TaskStatusUpdateRequest completeReq = new TaskStatusUpdateRequest(TaskStatus.COMPLETED, 4);
        mockMvc.perform(patch("/api/v1/tasks/{id}/status", task.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(completeReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.position").value(4))
                .andExpect(jsonPath("$.completedAt").value(notNullValue()));

        TaskStatusUpdateRequest reopenReq = new TaskStatusUpdateRequest(TaskStatus.IN_PROGRESS, null);
        mockMvc.perform(patch("/api/v1/tasks/{id}/status", task.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reopenReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.position").value(4))
                .andExpect(jsonPath("$.completedAt").value(nullValue()));

        TaskStatusUpdateRequest invalidReq = new TaskStatusUpdateRequest(null, 0);
        mockMvc.perform(patch("/api/v1/tasks/{id}/status", task.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidReq)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.status").exists());

        mockMvc.perform(patch("/api/v1/tasks/{id}/status", foreignTask.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(completeReq)))
                .andExpect(status().isNotFound());
    }

    @Test
    void bulkUpdateUpdatesMultipleTasksAndValidatesOwnership() throws Exception {
        Task first = createTask(primaryUser, "Bulk 1", null, TaskStatus.TODO, TaskPriority.LOW, null, 0, project);
        Task second = createTask(primaryUser, "Bulk 2", null, TaskStatus.IN_PROGRESS, TaskPriority.MEDIUM, null, 1, project);
        Task foreign = createTask(otherUser, "Foreign bulk", null, TaskStatus.TODO, TaskPriority.LOW, null, 0, null);

        BulkTaskUpdateRequest validBulk = new BulkTaskUpdateRequest(
                List.of(first.getId(), second.getId()),
                TaskStatus.COMPLETED,
                TaskPriority.HIGH,
                null,
                true
        );

        mockMvc.perform(patch("/api/v1/tasks/bulk")
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validBulk)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].status").value("COMPLETED"))
                .andExpect(jsonPath("$[0].priority").value("HIGH"))
                .andExpect(jsonPath("$[0].projectId").value(nullValue()))
                .andExpect(jsonPath("$[1].status").value("COMPLETED"))
                .andExpect(jsonPath("$[1].projectId").value(nullValue()));

        BulkTaskUpdateRequest emptyBulk = new BulkTaskUpdateRequest(List.of(), TaskStatus.TODO, null, null, false);
        mockMvc.perform(patch("/api/v1/tasks/bulk")
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(emptyBulk)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.taskIds").exists());

        BulkTaskUpdateRequest foreignBulk = new BulkTaskUpdateRequest(List.of(first.getId(), foreign.getId()), TaskStatus.TODO, null, null, false);
        mockMvc.perform(patch("/api/v1/tasks/bulk")
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(foreignBulk)))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteTaskDeletesOwnedTaskAndRejectsForeignOrMissing() throws Exception {
        Task ownTask = createTask(primaryUser, "Delete target", null, TaskStatus.TODO, TaskPriority.MEDIUM, null, 0, null);
        Task foreignTask = createTask(otherUser, "Keep target", null, TaskStatus.TODO, TaskPriority.MEDIUM, null, 0, null);

        mockMvc.perform(delete("/api/v1/tasks/{id}", ownTask.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNoContent());

        assertThat(taskRepository.findById(ownTask.getId())).isEmpty();

        mockMvc.perform(delete("/api/v1/tasks/{id}", foreignTask.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/v1/tasks/{id}", 999999L)
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound());
    }

    private User createUser(String name) {
        User user = new User();
        user.setName(name);
        user.setEmail("task-" + UUID.randomUUID() + "@example.com");
        user.setPasswordHash(passwordEncoder.encode("Password1!"));
        user.setRole("Product Lead");
        return userRepository.save(user);
    }

    private Project createProject(User owner, String name, String color) {
        Project p = new Project();
        p.setUser(owner);
        p.setName(name);
        p.setColor(color);
        return projectRepository.save(p);
    }

    private Label createLabel(User owner, String name, String color) {
        Label l = new Label();
        l.setUser(owner);
        l.setName(name);
        l.setColor(color);
        return labelRepository.save(l);
    }

    private Task createTask(
            User owner,
            String title,
            String description,
            TaskStatus status,
            TaskPriority priority,
            LocalDate dueDate,
            int position,
            Project proj,
            Label... labels
    ) {
        Task task = new Task();
        task.setUser(owner);
        task.setTitle(title);
        task.setDescription(description);
        task.setStatus(status);
        task.setPriority(priority);
        task.setDueDate(dueDate);
        task.setPosition(position);
        task.setProject(proj);
        if (status == TaskStatus.COMPLETED) {
            task.setCompletedAt(Instant.now());
        }
        for (Label l : labels) {
            task.getTaskLabels().add(new TaskLabel(task, l));
        }
        return taskRepository.save(task);
    }
}
