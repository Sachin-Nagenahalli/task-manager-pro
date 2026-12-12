package com.taskmanager.analytics;

import com.taskmanager.entity.ActivityLog;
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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class DashboardAnalyticsControllerTests {

    @Autowired
    private MockMvc mockMvc;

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

        LocalDate today = LocalDate.now();
        Instant todayNoonUtc = today.atStartOfDay(ZoneOffset.UTC).plusHours(12).toInstant();

        Project activeProject = createProject(primaryUser, "Launch Q4", "#6366f1", false);
        Project archivedProject = createProject(primaryUser, "Old Archive", "#94a3b8", true);
        Project foreignProject = createProject(otherUser, "Secret Project", "#ef4444", false);

        createTask(primaryUser, activeProject, "Ship release", TaskStatus.COMPLETED, TaskPriority.HIGH, today, todayNoonUtc);
        createTask(primaryUser, activeProject, "Fix blocker", TaskStatus.IN_PROGRESS, TaskPriority.URGENT, today.minusDays(2), null);
        createTask(primaryUser, activeProject, "Write docs", TaskStatus.TODO, TaskPriority.MEDIUM, today.plusDays(2), null);
        createTask(primaryUser, null, "Daily review", TaskStatus.TODO, TaskPriority.LOW, today, null);

        createTask(otherUser, foreignProject, "Other user task", TaskStatus.COMPLETED, TaskPriority.URGENT, today, todayNoonUtc);

        createActivity(primaryUser, "TASK", 1L, "CREATED", "Created Ship release");
        createActivity(otherUser, "TASK", 2L, "CREATED", "Other user activity");

        // Keep reference to archivedProject to verify dashboard summary excludes archived while analytics includes projects
        archivedProject.getId();
    }

    @Test
    void dashboardAndAnalyticsEndpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/dashboard/summary"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(get("/api/v1/dashboard/productivity"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/analytics/weekly"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/analytics/monthly"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getDashboardSummaryReturnsAggregatedMetricsForAuthenticatedUser() throws Exception {
        mockMvc.perform(get("/api/v1/dashboard/summary")
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalTasks").value(4))
                .andExpect(jsonPath("$.completedTasks").value(1))
                .andExpect(jsonPath("$.pendingTasks").value(3))
                .andExpect(jsonPath("$.overdueTasks").value(1))
                .andExpect(jsonPath("$.todayTasks").value(2))
                .andExpect(jsonPath("$.completionRate").value(25))
                .andExpect(jsonPath("$.priorityDistribution.LOW").value(1))
                .andExpect(jsonPath("$.priorityDistribution.MEDIUM").value(1))
                .andExpect(jsonPath("$.priorityDistribution.HIGH").value(1))
                .andExpect(jsonPath("$.priorityDistribution.URGENT").value(1))
                .andExpect(jsonPath("$.upcomingDeadlines", hasSize(2)))
                .andExpect(jsonPath("$.upcomingDeadlines[0].title").value("Daily review"))
                .andExpect(jsonPath("$.upcomingDeadlines[1].title").value("Write docs"))
                .andExpect(jsonPath("$.projectProgress", hasSize(1)))
                .andExpect(jsonPath("$.projectProgress[0].name").value("Launch Q4"))
                .andExpect(jsonPath("$.projectProgress[0].totalTasks").value(3))
                .andExpect(jsonPath("$.projectProgress[0].completedTasks").value(1))
                .andExpect(jsonPath("$.projectProgress[0].progressPercentage").value(33))
                .andExpect(jsonPath("$.recentActivity", hasSize(1)))
                .andExpect(jsonPath("$.recentActivity[0].description").value("Created Ship release"));
    }

    @Test
    void getDashboardProductivityReturnsSevenDayTrend() throws Exception {
        mockMvc.perform(get("/api/v1/dashboard/productivity")
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(7)))
                .andExpect(jsonPath("$[0].label").value(notNullValue()))
                .andExpect(jsonPath("$[6].completed").value(1));
    }

    @Test
    void getWeeklyAnalyticsReturnsSevenDayBreakdownAndProjectCompletion() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/weekly")
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.period").value("WEEKLY"))
                .andExpect(jsonPath("$.totalTasks").value(4))
                .andExpect(jsonPath("$.completedTasks").value(1))
                .andExpect(jsonPath("$.overdueTasks").value(1))
                .andExpect(jsonPath("$.completionPercentage").value(25))
                .andExpect(jsonPath("$.trend", hasSize(7)))
                .andExpect(jsonPath("$.trend[6].completed").value(1))
                .andExpect(jsonPath("$.priorityDistribution.HIGH").value(1))
                .andExpect(jsonPath("$.priorityDistribution.URGENT").value(1))
                .andExpect(jsonPath("$.projectCompletion", hasSize(2)))
                .andExpect(jsonPath("$.projectCompletion[?(@.projectName=='Launch Q4')].completed", contains(1)))
                .andExpect(jsonPath("$.projectCompletion[?(@.projectName=='Launch Q4')].remaining", contains(2)));
    }

    @Test
    void getMonthlyAnalyticsReturnsThirtyDayBreakdown() throws Exception {
        mockMvc.perform(get("/api/v1/analytics/monthly")
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.period").value("MONTHLY"))
                .andExpect(jsonPath("$.totalTasks").value(4))
                .andExpect(jsonPath("$.completedTasks").value(1))
                .andExpect(jsonPath("$.overdueTasks").value(1))
                .andExpect(jsonPath("$.completionPercentage").value(25))
                .andExpect(jsonPath("$.trend", hasSize(30)))
                .andExpect(jsonPath("$.trend[29].completed").value(1))
                .andExpect(jsonPath("$.priorityDistribution.LOW").value(1))
                .andExpect(jsonPath("$.priorityDistribution.MEDIUM").value(1));
    }

    private User createUser(String name) {
        User user = new User();
        user.setName(name);
        user.setEmail("analytics-" + UUID.randomUUID() + "@example.com");
        user.setPasswordHash(passwordEncoder.encode("Password1!"));
        user.setRole("Product Lead");
        return userRepository.save(user);
    }

    private Project createProject(User user, String name, String color, boolean archived) {
        Project project = new Project();
        project.setUser(user);
        project.setName(name);
        project.setColor(color);
        project.setArchived(archived);
        return projectRepository.save(project);
    }

    private Task createTask(
            User user,
            Project project,
            String title,
            TaskStatus status,
            TaskPriority priority,
            LocalDate dueDate,
            Instant completedAt
    ) {
        Task task = new Task();
        task.setUser(user);
        task.setProject(project);
        task.setTitle(title);
        task.setStatus(status);
        task.setPriority(priority);
        task.setDueDate(dueDate);
        task.setCompletedAt(completedAt);
        return taskRepository.save(task);
    }

    private void createActivity(User user, String entityType, Long entityId, String action, String description) {
        ActivityLog log = new ActivityLog();
        log.setUser(user);
        log.setEntityType(entityType);
        log.setEntityId(entityId);
        log.setAction(action);
        log.setDescription(description);
        activityLogRepository.save(log);
    }
}
