package com.taskmanager.dto.analytics;

import java.util.List;

public record ProductivityPoint(
        String label,
        long completed,
        long created
) {}
