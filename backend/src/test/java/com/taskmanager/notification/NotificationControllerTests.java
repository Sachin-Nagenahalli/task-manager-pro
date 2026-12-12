package com.taskmanager.notification;

import com.taskmanager.entity.Notification;
import com.taskmanager.entity.NotificationType;
import com.taskmanager.entity.Task;
import com.taskmanager.entity.TaskPriority;
import com.taskmanager.entity.TaskStatus;
import com.taskmanager.entity.User;
import com.taskmanager.repository.NotificationRepository;
import com.taskmanager.repository.TaskRepository;
import com.taskmanager.repository.UserRepository;
import com.taskmanager.security.JwtService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NotificationControllerTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TaskRepository taskRepository;

    @Autowired
    private NotificationRepository notificationRepository;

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
    void getNotificationsRequiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/notifications"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getNotificationsSyncsTaskAlertsAndExcludesOtherUsers() throws Exception {
        createTask(primaryUser, "Overdue item", TaskStatus.TODO, LocalDate.now().minusDays(1));
        createTask(primaryUser, "Tomorrow item", TaskStatus.IN_PROGRESS, LocalDate.now().plusDays(1));
        createTask(primaryUser, "Completed overdue item", TaskStatus.COMPLETED, LocalDate.now().minusDays(2));

        createNotification(otherUser, "Other alert", "Belongs to someone else", NotificationType.SYSTEM, false);

        mockMvc.perform(get("/api/v1/notifications")
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[*].title", containsInAnyOrder("Overdue task", "Upcoming deadline")))
                .andExpect(jsonPath("$[*].type", containsInAnyOrder("OVERDUE", "REMINDER")));
    }

    @Test
    void markAsReadMarksOwnedNotificationAndRejectsForeignNotification() throws Exception {
        Notification own = createNotification(primaryUser, "System notice", "Welcome", NotificationType.SYSTEM, false);
        Notification foreign = createNotification(otherUser, "Other notice", "Private", NotificationType.SYSTEM, false);

        mockMvc.perform(patch("/api/v1/notifications/{id}/read", own.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(own.getId()))
                .andExpect(jsonPath("$.read").value(true));

        assertThat(notificationRepository.findById(own.getId()).orElseThrow().isRead()).isTrue();

        mockMvc.perform(patch("/api/v1/notifications/{id}/read", foreign.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        assertThat(notificationRepository.findById(foreign.getId()).orElseThrow().isRead()).isFalse();
    }

    @Test
    void markAllAsReadMarksOnlyOwnedNotifications() throws Exception {
        Notification first = createNotification(primaryUser, "First", "Message 1", NotificationType.REMINDER, false);
        Notification second = createNotification(primaryUser, "Second", "Message 2", NotificationType.OVERDUE, false);
        Notification foreign = createNotification(otherUser, "Foreign", "Message 3", NotificationType.SYSTEM, false);

        mockMvc.perform(patch("/api/v1/notifications/read-all")
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNoContent());

        assertThat(notificationRepository.findById(first.getId()).orElseThrow().isRead()).isTrue();
        assertThat(notificationRepository.findById(second.getId()).orElseThrow().isRead()).isTrue();
        assertThat(notificationRepository.findById(foreign.getId()).orElseThrow().isRead()).isFalse();
    }

    @Test
    void deleteNotificationDeletesOwnedAndReturnsNotFoundForForeignOrMissing() throws Exception {
        Notification own = createNotification(primaryUser, "Delete me", "Temp", NotificationType.SYSTEM, false);
        Notification foreign = createNotification(otherUser, "Keep me", "Other", NotificationType.SYSTEM, false);

        mockMvc.perform(delete("/api/v1/notifications/{id}", own.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNoContent());

        assertThat(notificationRepository.findById(own.getId())).isEmpty();

        mockMvc.perform(delete("/api/v1/notifications/{id}", foreign.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        assertThat(notificationRepository.findById(foreign.getId())).isPresent();

        mockMvc.perform(delete("/api/v1/notifications/{id}", 999999L)
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound());
    }

    private User createUser(String name) {
        User user = new User();
        user.setName(name);
        user.setEmail("notif-" + UUID.randomUUID() + "@example.com");
        user.setPasswordHash(passwordEncoder.encode("Password1!"));
        user.setRole("Product Lead");
        return userRepository.save(user);
    }

    private Task createTask(User user, String title, TaskStatus status, LocalDate dueDate) {
        Task task = new Task();
        task.setUser(user);
        task.setTitle(title);
        task.setStatus(status);
        task.setPriority(TaskPriority.MEDIUM);
        task.setDueDate(dueDate);
        return taskRepository.save(task);
    }

    private Notification createNotification(
            User user,
            String title,
            String message,
            NotificationType type,
            boolean read
    ) {
        Notification notification = new Notification();
        notification.setUser(user);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setType(type);
        notification.setRead(read);
        return notificationRepository.save(notification);
    }

    private void cleanupUser(User user) {
        if (user == null || user.getId() == null) {
            return;
        }
        List<Notification> notifications = notificationRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
        notificationRepository.deleteAll(notifications);
        List<Task> tasks = taskRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
        taskRepository.deleteAll(tasks);
        userRepository.deleteById(user.getId());
    }
}
