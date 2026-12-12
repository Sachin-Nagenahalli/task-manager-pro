package com.taskmanager.dto.project;

import java.time.Instant;
import java.time.LocalDate;

public record ProjectResponse(
        Long id,
        String name,
        String description,
        String color,
        LocalDate deadline,
        boolean archived,
        long totalTasks,
        long completedTasks,
        int progressPercentage,
        Instant createdAt,
        Instant updatedAt
) {}
