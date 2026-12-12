package com.taskmanager.dto.auth;

public record AuthResponse(
        String accessToken,
        String refreshToken,
        String tokenType,
        long expiresInMs,
        UserResponse user
) {
    public AuthResponse(String accessToken, String refreshToken, long expiresInMs, UserResponse user) {
        this(accessToken, refreshToken, "Bearer", expiresInMs, user);
    }
}
