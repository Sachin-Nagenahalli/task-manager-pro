package com.taskmanager.dto.auth;

public record MessageResponse(
        String message,
        String resetTokenPreview
) {
    public MessageResponse(String message) {
        this(message, null);
    }
}
