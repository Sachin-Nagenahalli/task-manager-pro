package com.taskmanager.service;

import com.taskmanager.dto.analytics.ProductivityPoint;
import com.taskmanager.dto.dashboard.DashboardSummaryResponse;
import com.taskmanager.dto.dashboard.DashboardSummaryResponse.ActivityItem;
import com.taskmanager.dto.project.ProjectResponse;
import com.taskmanager.dto.task.TaskResponse;
import com.taskmanager.entity.Task;
import com.taskmanager.entity.TaskPriority;
import com.taskmanager.entity.TaskStatus;
import com.taskmanager.mapper.EntityMapper;
import com.taskmanager.repository.ActivityLogRepository;
import com.taskmanager.repository.TaskRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class DashboardService {

    private final TaskRepository taskRepository;
    private final ProjectService projectService;
    private final ActivityLogRepository activityLogRepository;
    private final EntityMapper mapper;

    public DashboardService(
            TaskRepository taskRepository,
            ProjectService projectService,
            ActivityLogRepository activityLogRepository,
            EntityMapper mapper
    ) {
        this.taskRepository = taskRepository;
        this.projectService = projectService;
        this.activityLogRepository = activityLogRepository;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getSummary(Long userId) {
        LocalDate today = LocalDate.now();
        List<Task> allTasks = taskRepository.findByUserIdOrderByCreatedAtDesc(userId);

        long total = allTasks.size();
        long completed = allTasks.stream().filter(t -> t.getStatus() == TaskStatus.COMPLETED).count();
        long pending = total - completed;
        long overdue = allTasks.stream()
                .filter(t -> t.getStatus() != TaskStatus.COMPLETED && t.getDueDate() != null && t.getDueDate().isBefore(today))
                .count();
        long todayTasks = allTasks.stream()
                .filter(t -> today.equals(t.getDueDate()))
                .count();
        int completionRate = total > 0 ? (int) Math.round((completed * 100.0) / total) : 0;

        Map<String, Long> priorityDistribution = new LinkedHashMap<>();
        for (TaskPriority priority : TaskPriority.values()) {
            long count = allTasks.stream().filter(t -> t.getPriority() == priority).count();
            priorityDistribution.put(priority.name(), count);
        }

        List<TaskResponse> upcomingDeadlines = taskRepository.findUpcomingByUserId(userId, today)
                .stream()
                .limit(6)
                .map(mapper::toTaskResponse)
                .toList();

        List<ProjectResponse> projectProgress = projectService.getProjects(userId)
                .stream()
                .filter(p -> !p.archived())
                .limit(5)
                .toList();

        List<ActivityItem> recentActivity = activityLogRepository
                .findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, 8))
                .stream()
                .map(log -> new ActivityItem(
                        log.getId(),
                        log.getEntityType(),
                        log.getEntityId(),
                        log.getAction(),
                        log.getDescription(),
                        log.getCreatedAt()
                ))
                .toList();

        return new DashboardSummaryResponse(
                total,
                completed,
                pending,
                overdue,
                todayTasks,
                completionRate,
                priorityDistribution,
                upcomingDeadlines,
                projectProgress,
                recentActivity
        );
    }

    @Transactional(readOnly = true)
    public List<ProductivityPoint> getProductivity(Long userId) {
        List<Task> allTasks = taskRepository.findByUserIdOrderByCreatedAtDesc(userId);
        LocalDate today = LocalDate.now();
        List<ProductivityPoint> points = new ArrayList<>();

        for (int i = 6; i >= 0; i--) {
            LocalDate day = today.minusDays(i);
            String label = day.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.ENGLISH);

            long createdCount = allTasks.stream()
                    .filter(t -> t.getCreatedAt() != null && toUtcLocalDate(t.getCreatedAt()).equals(day))
                    .count();
            long completedCount = allTasks.stream()
                    .filter(t -> t.getCompletedAt() != null && toUtcLocalDate(t.getCompletedAt()).equals(day))
                    .count();

            points.add(new ProductivityPoint(label, completedCount, createdCount));
        }

        return points;
    }

    private LocalDate toUtcLocalDate(Instant instant) {
        return instant.atZone(ZoneOffset.UTC).toLocalDate();
    }
}
