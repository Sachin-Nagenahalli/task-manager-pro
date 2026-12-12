package com.taskmanager.project;

import com.taskmanager.dto.project.ProjectRequest;
import com.taskmanager.entity.Project;
import com.taskmanager.entity.Task;
import com.taskmanager.entity.TaskPriority;
import com.taskmanager.entity.TaskStatus;
import com.taskmanager.entity.User;
import com.taskmanager.repository.ActivityLogRepository;
import com.taskmanager.repository.ProjectRepository;
import com.taskmanager.repository.TaskRepository;
import com.taskmanager.repository.UserRepository;
import com.taskmanager.security.JwtService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ProjectControllerTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private TaskRepository taskRepository;

    @Autowired
    private ActivityLogRepository activityLogRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private User primaryUser;
    private User otherUser;
    private String primaryToken;

    @BeforeEach
    void setUp() {
        primaryUser = createUser("Primary User");
        otherUser = createUser("Other User");
        primaryToken = jwtService.generateAccessToken(primaryUser.getId(), primaryUser.getEmail());
    }

    @AfterEach
    void tearDown() {
        cleanupUser(primaryUser);
        cleanupUser(otherUser);
    }

    @Test
    void projectsEndpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/projects"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/projects/1"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/projects")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProjectRequest("Auth Check", null, null, null, false))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(put("/api/v1/projects/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProjectRequest("Auth Check", null, null, null, false))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(delete("/api/v1/projects/1"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createListAndGetProjectByIdReturnProgressAndEnforceOwnership() throws Exception {
        LocalDate deadline = LocalDate.now().plusDays(10);
        ProjectRequest request = new ProjectRequest("Backend v2", "API modernization", "#0ea5e9", deadline, false);

        MvcResult createResult = mockMvc.perform(post("/api/v1/projects")
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(notNullValue()))
                .andExpect(jsonPath("$.name").value("Backend v2"))
                .andExpect(jsonPath("$.description").value("API modernization"))
                .andExpect(jsonPath("$.color").value("#0ea5e9"))
                .andExpect(jsonPath("$.deadline").value(deadline.toString()))
                .andExpect(jsonPath("$.archived").value(false))
                .andExpect(jsonPath("$.totalTasks").value(0))
                .andExpect(jsonPath("$.completedTasks").value(0))
                .andExpect(jsonPath("$.progressPercentage").value(0))
                .andReturn();

        JsonNode createdJson = objectMapper.readTree(createResult.getResponse().getContentAsString());
        Long projectId = createdJson.get("id").asLong();
        Project ownedProject = projectRepository.findById(projectId).orElseThrow();

        createTask(primaryUser, ownedProject, "Task 1", TaskStatus.COMPLETED);
        createTask(primaryUser, ownedProject, "Task 2", TaskStatus.TODO);

        Project foreignProject = createProject(otherUser, "Other Project");

        mockMvc.perform(get("/api/v1/projects")
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(projectId))
                .andExpect(jsonPath("$[0].totalTasks").value(2))
                .andExpect(jsonPath("$[0].completedTasks").value(1))
                .andExpect(jsonPath("$[0].progressPercentage").value(50));

        mockMvc.perform(get("/api/v1/projects/{id}", projectId)
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(projectId))
                .andExpect(jsonPath("$.totalTasks").value(2))
                .andExpect(jsonPath("$.completedTasks").value(1))
                .andExpect(jsonPath("$.progressPercentage").value(50));

        mockMvc.perform(get("/api/v1/projects/{id}", foreignProject.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        mockMvc.perform(get("/api/v1/projects/999999")
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void createProjectWithInvalidPayloadReturns400ValidationError() throws Exception {
        ProjectRequest invalid = new ProjectRequest("A", "Desc", "not-a-hex-color", null, false);

        mockMvc.perform(post("/api/v1/projects")
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalid)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.fieldErrors.name").value(notNullValue()))
                .andExpect(jsonPath("$.fieldErrors.color").value(notNullValue()));
    }

    @Test
    void updateProjectUpdatesOwnedAndRejectsForeignOrInvalid() throws Exception {
        Project own = createProject(primaryUser, "Original Project");
        Project foreign = createProject(otherUser, "Foreign Project");

        LocalDate newDeadline = LocalDate.now().plusDays(21);
        ProjectRequest updateRequest = new ProjectRequest("Renamed Project", "Updated scope", "#22c55e", newDeadline, true);

        mockMvc.perform(put("/api/v1/projects/{id}", own.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(own.getId()))
                .andExpect(jsonPath("$.name").value("Renamed Project"))
                .andExpect(jsonPath("$.description").value("Updated scope"))
                .andExpect(jsonPath("$.color").value("#22c55e"))
                .andExpect(jsonPath("$.deadline").value(newDeadline.toString()))
                .andExpect(jsonPath("$.archived").value(true));

        mockMvc.perform(put("/api/v1/projects/{id}", foreign.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateRequest)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        ProjectRequest invalid = new ProjectRequest("", null, "#123", null, false);
        mockMvc.perform(put("/api/v1/projects/{id}", own.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalid)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.name").value(notNullValue()));
    }

    @Test
    void deleteProjectDetachesTasksReturns204AndRejectsForeign() throws Exception {
        Project own = createProject(primaryUser, "Disposable Project");
        Task attachedTask = createTask(primaryUser, own, "Keep me", TaskStatus.TODO);
        Project foreign = createProject(otherUser, "Other Project");

        mockMvc.perform(delete("/api/v1/projects/{id}", own.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNoContent());

        assertThat(projectRepository.findById(own.getId())).isEmpty();
        List<Task> inboxTasks = taskRepository.findByUserIdAndProjectIsNullOrderByCreatedAtDesc(primaryUser.getId());
        assertThat(inboxTasks).extracting(Task::getId).contains(attachedTask.getId());

        mockMvc.perform(delete("/api/v1/projects/{id}", foreign.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        assertThat(projectRepository.findById(foreign.getId())).isPresent();
    }

    private User createUser(String name) {
        User user = new User();
        user.setName(name);
        user.setEmail("project-" + UUID.randomUUID() + "@example.com");
        user.setPasswordHash(passwordEncoder.encode("Password1!"));
        user.setRole("Product Lead");
        return userRepository.save(user);
    }

    private Project createProject(User user, String name) {
        Project project = new Project();
        project.setUser(user);
        project.setName(name);
        project.setColor("#6366f1");
        return projectRepository.save(project);
    }

    private Task createTask(User user, Project project, String title, TaskStatus status) {
        Task task = new Task();
        task.setUser(user);
        task.setProject(project);
        task.setTitle(title);
        task.setStatus(status);
        task.setPriority(TaskPriority.MEDIUM);
        return taskRepository.save(task);
    }

    private void cleanupUser(User user) {
        if (user == null || user.getId() == null) {
            return;
        }
        activityLogRepository.deleteAll(activityLogRepository.findByUserIdOrderByCreatedAtDesc(user.getId(), Pageable.unpaged()));
        taskRepository.deleteAll(taskRepository.findByUserIdOrderByCreatedAtDesc(user.getId()));
        projectRepository.deleteAll(projectRepository.findByUserIdOrderByCreatedAtDesc(user.getId()));
        userRepository.deleteById(user.getId());
    }
}
