package com.taskmanager.dto.task;

import com.taskmanager.entity.TaskPriority;
import com.taskmanager.entity.TaskStatus;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public record BulkTaskUpdateRequest(
        @NotEmpty(message = "At least one task id is required")
        List<Long> taskIds,
        TaskStatus status,
        TaskPriority priority,
        Long projectId,
        Boolean clearProject
) {}
