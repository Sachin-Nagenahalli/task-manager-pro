package com.taskmanager.service;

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
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final TaskRepository taskRepository;
    private final UserRepository userRepository;
    private final EntityMapper mapper;

    public NotificationService(
            NotificationRepository notificationRepository,
            TaskRepository taskRepository,
            UserRepository userRepository,
            EntityMapper mapper
    ) {
        this.notificationRepository = notificationRepository;
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
        this.mapper = mapper;
    }

    @Transactional
    public List<NotificationResponse> getNotifications(Long userId) {
        syncTaskAlerts(userId);
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(mapper::toNotificationResponse)
                .toList();
    }

    @Transactional
    public NotificationResponse markAsRead(Long userId, Long notificationId) {
        Notification notification = notificationRepository.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found."));
        notification.setRead(true);
        return mapper.toNotificationResponse(notificationRepository.save(notification));
    }

    @Transactional
    public void markAllAsRead(Long userId) {
        List<Notification> notifications = notificationRepository.findByUserIdOrderByCreatedAtDesc(userId);
        for (Notification notification : notifications) {
            notification.setRead(true);
        }
        notificationRepository.saveAll(notifications);
    }

    @Transactional
    public void deleteNotification(Long userId, Long notificationId) {
        Notification notification = notificationRepository.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found."));
        notificationRepository.delete(notification);
    }

    private void syncTaskAlerts(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        LocalDate today = LocalDate.now();
        LocalDate tomorrow = today.plusDays(1);
        List<Task> tasks = taskRepository.findByUserIdOrderByCreatedAtDesc(userId);

        for (Task task : tasks) {
            if (task.getStatus() == TaskStatus.COMPLETED || task.getDueDate() == null) {
                continue;
            }
            if (task.getDueDate().isBefore(today)) {
                String title = "Overdue task";
                if (!notificationRepository.existsByUserIdAndTaskIdAndTitle(userId, task.getId(), title)) {
                    create(user, task, title, "\"" + task.getTitle() + "\" was due on " + task.getDueDate() + ".", NotificationType.OVERDUE);
                }
            } else if (!task.getDueDate().isAfter(tomorrow)) {
                String title = "Upcoming deadline";
                if (!notificationRepository.existsByUserIdAndTaskIdAndTitle(userId, task.getId(), title)) {
                    create(user, task, title, "\"" + task.getTitle() + "\" is due on " + task.getDueDate() + ".", NotificationType.REMINDER);
                }
            }
        }
    }

    private void create(User user, Task task, String title, String message, NotificationType type) {
        Notification notification = new Notification();
        notification.setUser(user);
        notification.setTask(task);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setType(type);
        notification.setRead(false);
        notificationRepository.save(notification);
    }
}
