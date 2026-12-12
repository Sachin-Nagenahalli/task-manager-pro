package com.taskmanager.dto.notification;

import com.taskmanager.entity.NotificationType;

import java.time.Instant;

public record NotificationResponse(
        Long id,
        Long taskId,
        String title,
        String message,
        NotificationType type,
        boolean read,
        Instant createdAt
) {}
