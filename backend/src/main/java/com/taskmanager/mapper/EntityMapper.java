package com.taskmanager.mapper;

import com.taskmanager.dto.auth.UserResponse;
import com.taskmanager.dto.habit.HabitLogResponse;
import com.taskmanager.dto.habit.HabitResponse;
import com.taskmanager.dto.label.LabelResponse;
import com.taskmanager.dto.notification.NotificationResponse;
import com.taskmanager.dto.project.ProjectResponse;
import com.taskmanager.dto.settings.SettingsDtos.PreferencesResponse;
import com.taskmanager.dto.task.SubtaskDto;
import com.taskmanager.dto.task.TaskResponse;
import com.taskmanager.entity.Habit;
import com.taskmanager.entity.HabitLog;
import com.taskmanager.entity.Label;
import com.taskmanager.entity.Notification;
import com.taskmanager.entity.Project;
import com.taskmanager.entity.Task;
import com.taskmanager.entity.TaskStatus;
import com.taskmanager.entity.User;
import com.taskmanager.entity.UserPreference;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.List;

@Component
public class EntityMapper {

    public UserResponse toUserResponse(User user) {
        return new UserResponse(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getRole(),
                user.getBio(),
                user.getCreatedAt()
        );
    }

    public LabelResponse toLabelResponse(Label label) {
        return new LabelResponse(
                label.getId(),
                label.getName(),
                label.getColor(),
                label.getCreatedAt()
        );
    }

    public ProjectResponse toProjectResponse(Project project, long totalTasks, long completedTasks) {
        int progress = totalTasks > 0 ? (int) Math.round((completedTasks * 100.0) / totalTasks) : 0;
        return new ProjectResponse(
                project.getId(),
                project.getName(),
                project.getDescription(),
                project.getColor(),
                project.getDeadline(),
                project.isArchived(),
                totalTasks,
                completedTasks,
                progress,
                project.getCreatedAt(),
                project.getUpdatedAt()
        );
    }

    public TaskResponse toTaskResponse(Task task) {
        boolean overdue = task.getStatus() != TaskStatus.COMPLETED
                && task.getDueDate() != null
                && task.getDueDate().isBefore(LocalDate.now());

        List<LabelResponse> labels = task.getTaskLabels().stream()
                .map(tl -> toLabelResponse(tl.getLabel()))
                .toList();

        List<SubtaskDto> subtasks = task.getSubtasks().stream()
                .map(s -> new SubtaskDto(s.getId(), s.getTitle(), s.isCompleted(), s.getPosition()))
                .toList();

        return new TaskResponse(
                task.getId(),
                task.getTitle(),
                task.getDescription(),
                task.getStatus(),
                task.getPriority(),
                task.getDueDate(),
                task.getDueTime(),
                task.getCompletedAt(),
                task.getPosition(),
                task.getProject() != null ? task.getProject().getId() : null,
                task.getProject() != null ? task.getProject().getName() : null,
                task.getProject() != null ? task.getProject().getColor() : null,
                labels,
                subtasks,
                overdue,
                task.getCreatedAt(),
                task.getUpdatedAt()
        );
    }

    public HabitResponse toHabitResponse(Habit habit, List<HabitLog> logs) {
        LocalDate today = LocalDate.now();
        boolean completedToday = logs.stream()
                .anyMatch(l -> today.equals(l.getLogDate()) && l.getCompletedCount() >= habit.getTargetCount());

        List<HabitLogResponse> recentLogs = logs.stream()
                .limit(14)
                .map(l -> new HabitLogResponse(
                        l.getId(),
                        l.getLogDate(),
                        l.getCompletedCount(),
                        l.getNotes(),
                        l.getCreatedAt()
                ))
                .toList();

        return new HabitResponse(
                habit.getId(),
                habit.getName(),
                habit.getDescription(),
                habit.getFrequency(),
                habit.getTargetCount(),
                habit.getColor(),
                habit.getCurrentStreak(),
                habit.getLongestStreak(),
                completedToday,
                recentLogs,
                habit.getCreatedAt()
        );
    }

    public NotificationResponse toNotificationResponse(Notification notification) {
        return new NotificationResponse(
                notification.getId(),
                notification.getTask() != null ? notification.getTask().getId() : null,
                notification.getTitle(),
                notification.getMessage(),
                notification.getType(),
                notification.isRead(),
                notification.getCreatedAt()
        );
    }

    public PreferencesResponse toPreferencesResponse(UserPreference pref) {
        return new PreferencesResponse(
                pref.getTheme(),
                pref.isEmailNotifications(),
                pref.isPushReminders(),
                pref.isOverdueAlerts(),
                pref.isDailyDigest(),
                pref.getDefaultView()
        );
    }
}
