package com.taskmanager.dto.habit;

import java.time.Instant;
import java.time.LocalDate;

public record HabitLogResponse(
        Long id,
        LocalDate logDate,
        int completedCount,
        String notes,
        Instant createdAt
) {}
