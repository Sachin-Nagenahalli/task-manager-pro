package com.taskmanager.dto.dashboard;

import com.taskmanager.dto.project.ProjectResponse;
import com.taskmanager.dto.task.TaskResponse;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public record DashboardSummaryResponse(
        long totalTasks,
        long completedTasks,
        long pendingTasks,
        long overdueTasks,
        long todayTasks,
        int completionRate,
        Map<String, Long> priorityDistribution,
        List<TaskResponse> upcomingDeadlines,
        List<ProjectResponse> projectProgress,
        List<ActivityItem> recentActivity
) {
    public record ActivityItem(
            Long id,
            String entityType,
            Long entityId,
            String action,
            String description,
            Instant createdAt
    ) {}
}
