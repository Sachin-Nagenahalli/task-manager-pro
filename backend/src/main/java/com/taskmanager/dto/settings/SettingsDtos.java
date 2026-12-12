package com.taskmanager.dto.settings;

import com.taskmanager.entity.ThemeMode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class SettingsDtos {
    public record ProfileUpdateRequest(
            @NotBlank(message = "Name is required")
            @Size(min = 2, max = 120, message = "Name must be between 2 and 120 characters")
            String name,

            @Size(max = 100, message = "Role must be at most 100 characters")
            String role,

            @Size(max = 500, message = "Bio must be at most 500 characters")
            String bio
    ) {}

    public record PasswordChangeRequest(
            @NotBlank(message = "Current password is required")
            String currentPassword,

            @NotBlank(message = "New password is required")
            @Size(min = 6, max = 100, message = "New password must be at least 6 characters")
            String newPassword
    ) {}

    public record PreferencesRequest(
            ThemeMode theme,
            Boolean emailNotifications,
            Boolean pushReminders,
            Boolean overdueAlerts,
            Boolean dailyDigest,
            String defaultView
    ) {}

    public record PreferencesResponse(
            ThemeMode theme,
            boolean emailNotifications,
            boolean pushReminders,
            boolean overdueAlerts,
            boolean dailyDigest,
            String defaultView
    ) {}
}
