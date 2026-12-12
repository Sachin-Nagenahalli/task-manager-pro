package com.taskmanager.dto.task;

import com.taskmanager.entity.TaskPriority;
import com.taskmanager.entity.TaskStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public record TaskRequest(
        @NotBlank(message = "Task title is required")
        @Size(min = 1, max = 200, message = "Title must be between 1 and 200 characters")
        String title,

        @Size(max = 4000, message = "Description must be at most 4000 characters")
        String description,

        TaskStatus status,
        TaskPriority priority,
        LocalDate dueDate,
        LocalTime dueTime,
        Long projectId,
        List<Long> labelIds,
        @Valid List<SubtaskDto> subtasks,
        Integer position
) {}
