package com.taskmanager.dto.habit;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record HabitLogRequest(
        LocalDate logDate,

        @Min(value = 1, message = "Completed count must be at least 1")
        Integer completedCount,

        @Size(max = 300, message = "Notes must be at most 300 characters")
        String notes
) {}
