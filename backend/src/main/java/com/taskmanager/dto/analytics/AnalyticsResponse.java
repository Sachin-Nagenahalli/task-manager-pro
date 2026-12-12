package com.taskmanager.dto.analytics;

import java.util.List;
import java.util.Map;

public record AnalyticsResponse(
        String period,
        long totalTasks,
        long completedTasks,
        long overdueTasks,
        int completionPercentage,
        List<ProductivityPoint> trend,
        Map<String, Long> priorityDistribution,
        List<ProjectCompletionItem> projectCompletion
) {
    public record ProjectCompletionItem(
            String projectName,
            String color,
            long completed,
            long remaining
    ) {}
}
