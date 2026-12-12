package com.taskmanager.integration;

import com.taskmanager.entity.ActivityLog;
import com.taskmanager.entity.Habit;
import com.taskmanager.entity.HabitFrequency;
import com.taskmanager.entity.HabitLog;
import com.taskmanager.entity.Label;
import com.taskmanager.entity.Notification;
import com.taskmanager.entity.NotificationType;
import com.taskmanager.entity.Project;
import com.taskmanager.entity.Subtask;
import com.taskmanager.entity.Task;
import com.taskmanager.entity.TaskLabel;
import com.taskmanager.entity.TaskPriority;
import com.taskmanager.entity.TaskStatus;
import com.taskmanager.entity.ThemeMode;
import com.taskmanager.entity.User;
import com.taskmanager.entity.UserPreference;
import com.taskmanager.repository.ActivityLogRepository;
import com.taskmanager.repository.HabitLogRepository;
import com.taskmanager.repository.HabitRepository;
import com.taskmanager.repository.LabelRepository;
import com.taskmanager.repository.NotificationRepository;
import com.taskmanager.repository.ProjectRepository;
import com.taskmanager.repository.SubtaskRepository;
import com.taskmanager.repository.TaskRepository;
import com.taskmanager.repository.UserPreferenceRepository;
import com.taskmanager.repository.UserRepository;
import com.taskmanager.security.JwtService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Table;
import jakarta.persistence.metamodel.EntityType;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class SecurityAndRepositoryIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private LabelRepository labelRepository;

    @Autowired
    private TaskRepository taskRepository;

    @Autowired
    private SubtaskRepository subtaskRepository;

    @Autowired
    private HabitRepository habitRepository;

    @Autowired
    private HabitLogRepository habitLogRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private ActivityLogRepository activityLogRepository;

    @Autowired
    private UserPreferenceRepository userPreferenceRepository;

    @Test
    void actuatorHealthIsPublicWhileProtectedEndpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));

        List<String> protectedGetPaths = List.of(
                "/actuator/info",
                "/api/v1/tasks",
                "/api/v1/projects",
                "/api/v1/labels",
                "/api/v1/habits",
                "/api/v1/dashboard/summary",
                "/api/v1/dashboard/productivity",
                "/api/v1/analytics/weekly",
                "/api/v1/analytics/monthly",
                "/api/v1/notifications",
                "/api/v1/settings/profile",
                "/api/v1/settings/preferences"
        );

        for (String path : protectedGetPaths) {
            mockMvc.perform(get(path))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.status").value(401))
                    .andExpect(jsonPath("$.error").value("Unauthorized"))
                    .andExpect(jsonPath("$.path").value(path));
        }

        mockMvc.perform(post("/api/v1/tasks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Unauthorized task\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void invalidBearerTokenReturns401AndValidJwtGrantsAccess() throws Exception {
        User user = createAndSaveUser("sec-" + UUID.randomUUID() + "@example.com");
        String validToken = jwtService.generateAccessToken(user.getId(), user.getEmail());

        mockMvc.perform(get("/api/v1/tasks")
                        .header("Authorization", "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(get("/api/v1/tasks")
                        .header("Authorization", "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());
    }

    @Test
    void flywayV1MigrationAndJpaMetamodelDefineAllExpectedTables() throws Exception {
        ClassPathResource migration = new ClassPathResource("db/migration/V1__init_schema.sql");
        assertThat(migration.exists()).isTrue();
        String sql = new String(migration.getInputStream().readAllBytes(), StandardCharsets.UTF_8);

        Set<String> expectedTables = Set.of(
                "users",
                "projects",
                "tasks",
                "labels",
                "task_labels",
                "subtasks",
                "habits",
                "habit_logs",
                "notifications",
                "activity_logs",
                "user_preferences"
        );

        for (String tableName : expectedTables) {
            assertThat(sql).contains("CREATE TABLE " + tableName);
        }

        Set<String> mappedTables = entityManager.getMetamodel().getEntities().stream()
                .map(EntityType::getJavaType)
                .map(type -> type.getAnnotation(Table.class))
                .filter(table -> table != null && !table.name().isBlank())
                .map(Table::name)
                .collect(Collectors.toSet());

        assertThat(mappedTables).containsAll(expectedTables);
    }

    @Test
    void repositoryQueriesAndJpaSchemaMappingsWorkEndToEnd() {
        String email = "repo-" + UUID.randomUUID() + "@example.com";
        User owner = createAndSaveUser(email);
        owner.setResetToken("reset-" + UUID.randomUUID());
        owner.setResetTokenExpiresAt(Instant.now().plusSeconds(3600));
        owner = userRepository.save(owner);

        User otherUser = createAndSaveUser("other-" + UUID.randomUUID() + "@example.com");

        assertThat(userRepository.existsByEmailIgnoreCase(email.toUpperCase())).isTrue();
        assertThat(userRepository.findByEmailIgnoreCase(email.toUpperCase())).contains(owner);
        assertThat(userRepository.findByResetToken(owner.getResetToken())).contains(owner);

        UserPreference preference = new UserPreference();
        preference.setUser(owner);
        preference.setTheme(ThemeMode.DARK);
        preference.setDefaultView("KANBAN");
        userPreferenceRepository.save(preference);
        assertThat(userPreferenceRepository.findByUserId(owner.getId()))
                .get()
                .satisfies(pref -> {
                    assertThat(pref.getTheme()).isEqualTo(ThemeMode.DARK);
                    assertThat(pref.getDefaultView()).isEqualTo("KANBAN");
                });

        Project project = new Project();
        project.setUser(owner);
        project.setName("Platform QA");
        project.setColor("#6366f1");
        project.setDeadline(LocalDate.now().plusDays(10));
        project = projectRepository.save(project);

        assertThat(projectRepository.findByUserIdOrderByCreatedAtDesc(owner.getId())).hasSize(1);
        assertThat(projectRepository.findByIdAndUserId(project.getId(), owner.getId())).isPresent();
        assertThat(projectRepository.findByIdAndUserId(project.getId(), otherUser.getId())).isEmpty();

        Label urgentLabel = new Label();
        urgentLabel.setUser(owner);
        urgentLabel.setName("Urgent");
        urgentLabel.setColor("#ef4444");
        urgentLabel = labelRepository.save(urgentLabel);

        assertThat(labelRepository.existsByUserIdAndNameIgnoreCase(owner.getId(), "urgent")).isTrue();
        assertThat(labelRepository.findByUserIdOrderByNameAsc(owner.getId())).hasSize(1);
        assertThat(labelRepository.findByIdAndUserId(urgentLabel.getId(), otherUser.getId())).isEmpty();

        LocalDate today = LocalDate.now();

        Task overdueTask = new Task();
        overdueTask.setUser(owner);
        overdueTask.setProject(project);
        overdueTask.setTitle("Overdue task");
        overdueTask.setStatus(TaskStatus.TODO);
        overdueTask.setPriority(TaskPriority.URGENT);
        overdueTask.setDueDate(today.minusDays(2));
        overdueTask.setDueTime(LocalTime.of(9, 30));
        overdueTask.setPosition(1);
        overdueTask.getTaskLabels().add(new TaskLabel(overdueTask, urgentLabel));

        Subtask subtask = new Subtask();
        subtask.setTask(overdueTask);
        subtask.setTitle("Write verification check");
        subtask.setCompleted(false);
        subtask.setPosition(0);
        overdueTask.getSubtasks().add(subtask);
        overdueTask = taskRepository.save(overdueTask);

        Task todayTask = new Task();
        todayTask.setUser(owner);
        todayTask.setProject(project);
        todayTask.setTitle("Today task");
        todayTask.setStatus(TaskStatus.IN_PROGRESS);
        todayTask.setPriority(TaskPriority.HIGH);
        todayTask.setDueDate(today);
        todayTask.setPosition(2);
        todayTask = taskRepository.save(todayTask);

        Task completedTask = new Task();
        completedTask.setUser(owner);
        completedTask.setProject(null);
        completedTask.setTitle("Inbox completed task");
        completedTask.setStatus(TaskStatus.COMPLETED);
        completedTask.setPriority(TaskPriority.LOW);
        completedTask.setDueDate(today.plusDays(1));
        completedTask.setCompletedAt(Instant.now());
        completedTask = taskRepository.save(completedTask);

        entityManager.flush();
        entityManager.clear();

        assertThat(taskRepository.findByIdAndUserId(overdueTask.getId(), owner.getId())).isPresent();
        assertThat(taskRepository.findByIdAndUserId(overdueTask.getId(), otherUser.getId())).isEmpty();
        assertThat(taskRepository.findByUserIdOrderByCreatedAtDesc(owner.getId())).hasSize(3);
        assertThat(taskRepository.findByUserIdAndProjectIdOrderByPositionAscCreatedAtDesc(owner.getId(), project.getId()))
                .extracting(Task::getTitle)
                .containsExactly("Overdue task", "Today task");
        assertThat(taskRepository.findByUserIdAndProjectIsNullOrderByCreatedAtDesc(owner.getId()))
                .extracting(Task::getTitle)
                .containsExactly("Inbox completed task");

        assertThat(taskRepository.countByUserId(owner.getId())).isEqualTo(3L);
        assertThat(taskRepository.countByUserIdAndStatus(owner.getId(), TaskStatus.COMPLETED)).isEqualTo(1L);
        assertThat(taskRepository.countByProjectId(project.getId())).isEqualTo(2L);
        assertThat(taskRepository.countByProjectIdAndStatus(project.getId(), TaskStatus.TODO)).isEqualTo(1L);
        assertThat(taskRepository.countOverdueByUserId(owner.getId(), today)).isEqualTo(1L);
        assertThat(taskRepository.countTodayByUserId(owner.getId(), today)).isEqualTo(1L);
        assertThat(taskRepository.findUpcomingByUserId(owner.getId(), today))
                .extracting(Task::getTitle)
                .containsExactly("Today task");
        assertThat(taskRepository.findByUserIdAndCompletedAtBetween(
                owner.getId(),
                Instant.now().minusSeconds(60),
                Instant.now().plusSeconds(60)
        )).hasSize(1);

        Long savedSubtaskId = overdueTask.getSubtasks().get(0).getId();
        assertThat(subtaskRepository.findByIdAndTaskId(savedSubtaskId, overdueTask.getId())).isPresent();

        Habit habit = new Habit();
        habit.setUser(owner);
        habit.setName("Daily Integration Review");
        habit.setFrequency(HabitFrequency.DAILY);
        habit.setTargetCount(1);
        habit.setColor("#10b981");
        habit = habitRepository.save(habit);

        HabitLog habitLog = new HabitLog();
        habitLog.setHabit(habit);
        habitLog.setLogDate(today);
        habitLog.setCompletedCount(1);
        habitLogRepository.save(habitLog);

        assertThat(habitRepository.findByUserIdOrderByCreatedAtDesc(owner.getId())).hasSize(1);
        assertThat(habitRepository.findByIdAndUserId(habit.getId(), otherUser.getId())).isEmpty();
        assertThat(habitLogRepository.findByHabitIdAndLogDate(habit.getId(), today)).isPresent();
        assertThat(habitLogRepository.findByHabitIdOrderByLogDateDesc(habit.getId())).hasSize(1);

        Notification notification = new Notification();
        notification.setUser(owner);
        notification.setTask(overdueTask);
        notification.setTitle("Task overdue");
        notification.setMessage("Overdue task needs attention");
        notification.setType(NotificationType.OVERDUE);
        notification.setRead(false);
        notification = notificationRepository.save(notification);

        assertThat(notificationRepository.findByUserIdOrderByCreatedAtDesc(owner.getId())).hasSize(1);
        assertThat(notificationRepository.findByIdAndUserId(notification.getId(), owner.getId())).isPresent();
        assertThat(notificationRepository.countByUserIdAndReadFalse(owner.getId())).isEqualTo(1L);
        assertThat(notificationRepository.existsByUserIdAndTaskIdAndTitle(
                owner.getId(), overdueTask.getId(), "Task overdue")).isTrue();

        ActivityLog activityLog = new ActivityLog();
        activityLog.setUser(owner);
        activityLog.setEntityType("TASK");
        activityLog.setEntityId(overdueTask.getId());
        activityLog.setAction("CREATED");
        activityLog.setDescription("Created overdue task");
        activityLogRepository.save(activityLog);

        assertThat(activityLogRepository.findByUserIdOrderByCreatedAtDesc(owner.getId(), PageRequest.of(0, 10)))
                .hasSize(1);
    }

    private User createAndSaveUser(String email) {
        User user = new User();
        user.setName("QA Integration User");
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode("Password123!"));
        user.setRole("QA Engineer");
        return userRepository.save(user);
    }
}
