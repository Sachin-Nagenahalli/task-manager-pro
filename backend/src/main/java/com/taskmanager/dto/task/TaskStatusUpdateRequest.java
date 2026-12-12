package com.taskmanager.dto.task;

import com.taskmanager.entity.TaskStatus;
import jakarta.validation.constraints.NotNull;

public record TaskStatusUpdateRequest(
        @NotNull(message = "Task status is required")
        TaskStatus status,
        Integer position
) {}
