package com.taskmanager.dto.habit;

import com.taskmanager.entity.HabitFrequency;

import java.time.Instant;
import java.util.List;

public record HabitResponse(
        Long id,
        String name,
        String description,
        HabitFrequency frequency,
        int targetCount,
        String color,
        int currentStreak,
        int longestStreak,
        boolean completedToday,
        List<HabitLogResponse> recentLogs,
        Instant createdAt
) {}
