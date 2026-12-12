package com.taskmanager.dto.label;

import java.time.Instant;

public record LabelResponse(
        Long id,
        String name,
        String color,
        Instant createdAt
) {}
