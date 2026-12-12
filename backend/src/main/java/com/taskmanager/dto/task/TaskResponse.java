package com.taskmanager.dto.task;

import com.taskmanager.dto.label.LabelResponse;
import com.taskmanager.entity.TaskPriority;
import com.taskmanager.entity.TaskStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public record TaskResponse(
        Long id,
        String title,
        String description,
        TaskStatus status,
        TaskPriority priority,
        LocalDate dueDate,
        LocalTime dueTime,
        Instant completedAt,
        int position,
        Long projectId,
        String projectName,
        String projectColor,
        List<LabelResponse> labels,
        List<SubtaskDto> subtasks,
        boolean overdue,
        Instant createdAt,
        Instant updatedAt
) {}
