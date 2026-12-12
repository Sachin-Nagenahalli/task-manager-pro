package com.taskmanager.service;

import com.taskmanager.dto.analytics.AnalyticsResponse;
import com.taskmanager.dto.analytics.AnalyticsResponse.ProjectCompletionItem;
import com.taskmanager.dto.analytics.ProductivityPoint;
import com.taskmanager.dto.project.ProjectResponse;
import com.taskmanager.entity.Task;
import com.taskmanager.entity.TaskPriority;
import com.taskmanager.entity.TaskStatus;
import com.taskmanager.repository.TaskRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class AnalyticsService {

    private static final DateTimeFormatter MONTH_DAY = DateTimeFormatter.ofPattern("MMM d");

    private final TaskRepository taskRepository;
    private final ProjectService projectService;

    public AnalyticsService(TaskRepository taskRepository, ProjectService projectService) {
        this.taskRepository = taskRepository;
        this.projectService = projectService;
    }

    @Transactional(readOnly = true)
    public AnalyticsResponse getWeeklyAnalytics(Long userId) {
        return buildAnalytics(userId, "WEEKLY", 7);
    }

    @Transactional(readOnly = true)
    public AnalyticsResponse getMonthlyAnalytics(Long userId) {
        return buildAnalytics(userId, "MONTHLY", 30);
    }

    private AnalyticsResponse buildAnalytics(Long userId, String period, int days) {
        LocalDate today = LocalDate.now();
        List<Task> tasks = taskRepository.findByUserIdOrderByCreatedAtDesc(userId);

        long total = tasks.size();
        long completed = tasks.stream().filter(t -> t.getStatus() == TaskStatus.COMPLETED).count();
        long overdue = tasks.stream()
                .filter(t -> t.getStatus() != TaskStatus.COMPLETED && t.getDueDate() != null && t.getDueDate().isBefore(today))
                .count();
        int completionPct = total > 0 ? (int) Math.round((completed * 100.0) / total) : 0;

        List<ProductivityPoint> trend = new ArrayList<>();
        for (int i = days - 1; i >= 0; i--) {
            LocalDate day = today.minusDays(i);
            String label = days <= 7
                    ? day.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.ENGLISH)
                    : day.format(MONTH_DAY);

            long createdCount = tasks.stream()
                    .filter(t -> t.getCreatedAt() != null && toUtcDate(t.getCreatedAt()).equals(day))
                    .count();
            long completedCount = tasks.stream()
                    .filter(t -> t.getCompletedAt() != null && toUtcDate(t.getCompletedAt()).equals(day))
                    .count();
            trend.add(new ProductivityPoint(label, completedCount, createdCount));
        }

        Map<String, Long> priorityDist = new LinkedHashMap<>();
        for (TaskPriority priority : TaskPriority.values()) {
            long count = tasks.stream().filter(t -> t.getPriority() == priority).count();
            priorityDist.put(priority.name(), count);
        }

        List<ProjectResponse> projects = projectService.getProjects(userId);
        List<ProjectCompletionItem> projectCompletion = projects.stream()
                .map(p -> new ProjectCompletionItem(
                        p.name(),
                        p.color(),
                        p.completedTasks(),
                        Math.max(0, p.totalTasks() - p.completedTasks())
                ))
                .toList();

        return new AnalyticsResponse(
                period,
                total,
                completed,
                overdue,
                completionPct,
                trend,
                priorityDist,
                projectCompletion
        );
    }

    private LocalDate toUtcDate(Instant instant) {
        return instant.atZone(ZoneOffset.UTC).toLocalDate();
    }
}
