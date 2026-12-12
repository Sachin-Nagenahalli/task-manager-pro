package com.taskmanager.dto.auth;

import java.time.Instant;

public record UserResponse(
        Long id,
        String name,
        String email,
        String role,
        String bio,
        Instant createdAt
) {}
