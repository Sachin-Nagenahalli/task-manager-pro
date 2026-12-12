package com.taskmanager.dto.habit;

import com.taskmanager.entity.HabitFrequency;
import com.taskmanager.validation.ValidHexColor;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record HabitRequest(
        @NotBlank(message = "Habit name is required")
        @Size(min = 2, max = 140, message = "Habit name must be between 2 and 140 characters")
        String name,

        @Size(max = 500, message = "Description must be at most 500 characters")
        String description,

        HabitFrequency frequency,

        @Min(value = 1, message = "Target count must be at least 1")
        Integer targetCount,

        @ValidHexColor
        String color
) {}
