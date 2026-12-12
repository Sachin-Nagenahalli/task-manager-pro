package com.taskmanager.notification;

import com.taskmanager.dto.notification.NotificationResponse;
import com.taskmanager.entity.Notification;
import com.taskmanager.entity.NotificationType;
import com.taskmanager.entity.Task;
import com.taskmanager.entity.TaskStatus;
import com.taskmanager.entity.User;
import com.taskmanager.exception.ResourceNotFoundException;
import com.taskmanager.mapper.EntityMapper;
import com.taskmanager.repository.NotificationRepository;
import com.taskmanager.repository.TaskRepository;
import com.taskmanager.repository.UserRepository;
import com.taskmanager.service.NotificationService;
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
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTests {

    @Mock
    private NotificationRepository notificationRepository;

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private UserRepository userRepository;

    private NotificationService notificationService;
    private User user;

    @BeforeEach
    void setUp() {
        notificationService = new NotificationService(
                notificationRepository,
                taskRepository,
                userRepository,
                new EntityMapper()
        );
        user = new User();
        user.setId(1L);
        user.setName("Alex Morgan");
        user.setEmail("alex@example.com");
    }

    @Test
    void getNotificationsSyncsOverdueAndUpcomingAlertsAndReturnsList() {
        Task overdueTask = new Task();
        overdueTask.setId(10L);
        overdueTask.setUser(user);
        overdueTask.setTitle("Overdue Task");
        overdueTask.setStatus(TaskStatus.TODO);
        overdueTask.setDueDate(LocalDate.now().minusDays(1));

        Task upcomingTask = new Task();
        upcomingTask.setId(11L);
        upcomingTask.setUser(user);
        upcomingTask.setTitle("Upcoming Task");
        upcomingTask.setStatus(TaskStatus.IN_PROGRESS);
        upcomingTask.setDueDate(LocalDate.now().plusDays(1));

        Task completedTask = new Task();
        completedTask.setId(12L);
        completedTask.setUser(user);
        completedTask.setTitle("Done Task");
        completedTask.setStatus(TaskStatus.COMPLETED);
        completedTask.setDueDate(LocalDate.now().minusDays(2));

        Notification existing = new Notification();
        existing.setId(100L);
        existing.setUser(user);
        existing.setTask(overdueTask);
        existing.setTitle("Overdue task");
        existing.setMessage("Overdue message");
        existing.setType(NotificationType.OVERDUE);
        existing.setRead(false);

        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(taskRepository.findByUserIdOrderByCreatedAtDesc(1L))
                .thenReturn(List.of(overdueTask, upcomingTask, completedTask));
        when(notificationRepository.existsByUserIdAndTaskIdAndTitle(eq(1L), any(), anyString()))
                .thenReturn(false);
        when(notificationRepository.findByUserIdOrderByCreatedAtDesc(1L))
                .thenReturn(List.of(existing));

        List<NotificationResponse> responses = notificationService.getNotifications(1L);

        ArgumentCaptor<Notification> savedCaptor = ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository, times(2)).save(savedCaptor.capture());
        List<Notification> created = savedCaptor.getAllValues();
        assertThat(created).extracting(Notification::getType)
                .containsExactlyInAnyOrder(NotificationType.OVERDUE, NotificationType.REMINDER);
        assertThat(responses).hasSize(1);
        assertThat(responses.getFirst().id()).isEqualTo(100L);
    }

    @Test
    void markAsReadUpdatesReadFlag() {
        Notification notification = new Notification();
        notification.setId(5L);
        notification.setUser(user);
        notification.setTitle("Reminder");
        notification.setMessage("Due soon");
        notification.setType(NotificationType.REMINDER);
        notification.setRead(false);

        when(notificationRepository.findByIdAndUserId(5L, 1L)).thenReturn(Optional.of(notification));
        when(notificationRepository.save(notification)).thenReturn(notification);

        NotificationResponse response = notificationService.markAsRead(1L, 5L);

        assertThat(response.read()).isTrue();
        verify(notificationRepository).save(notification);
    }

    @Test
    void markAsReadThrowsWhenNotFoundOrNotOwned() {
        when(notificationRepository.findByIdAndUserId(99L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> notificationService.markAsRead(1L, 99L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Notification not found.");
    }

    @Test
    void markAllAsReadMarksAllUserNotifications() {
        Notification n1 = new Notification();
        n1.setId(1L);
        n1.setUser(user);
        n1.setRead(false);

        Notification n2 = new Notification();
        n2.setId(2L);
        n2.setUser(user);
        n2.setRead(false);

        when(notificationRepository.findByUserIdOrderByCreatedAtDesc(1L)).thenReturn(List.of(n1, n2));

        notificationService.markAllAsRead(1L);

        assertThat(n1.isRead()).isTrue();
        assertThat(n2.isRead()).isTrue();
        verify(notificationRepository).saveAll(List.of(n1, n2));
    }

    @Test
    void deleteNotificationDeletesOwnedNotification() {
        Notification notification = new Notification();
        notification.setId(7L);
        notification.setUser(user);

        when(notificationRepository.findByIdAndUserId(7L, 1L)).thenReturn(Optional.of(notification));

        notificationService.deleteNotification(1L, 7L);

        verify(notificationRepository).delete(notification);
    }

    @Test
    void deleteNotificationThrowsWhenNotFoundOrNotOwned() {
        when(notificationRepository.findByIdAndUserId(7L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> notificationService.deleteNotification(1L, 7L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Notification not found.");

        verify(notificationRepository, never()).delete(any());
    }
}
