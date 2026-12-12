package com.taskmanager.controller;

import com.taskmanager.dto.auth.MessageResponse;
import com.taskmanager.dto.auth.UserResponse;
import com.taskmanager.dto.settings.SettingsDtos.PasswordChangeRequest;
import com.taskmanager.dto.settings.SettingsDtos.PreferencesRequest;
import com.taskmanager.dto.settings.SettingsDtos.PreferencesResponse;
import com.taskmanager.dto.settings.SettingsDtos.ProfileUpdateRequest;
import com.taskmanager.security.AuthenticatedUser;
import com.taskmanager.service.SettingsService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/settings")
public class SettingsController {

    private final SettingsService settingsService;

    public SettingsController(SettingsService settingsService) {
        this.settingsService = settingsService;
    }

    @GetMapping("/profile")
    public ResponseEntity<UserResponse> getProfile(
            @AuthenticationPrincipal AuthenticatedUser currentUser
    ) {
        return ResponseEntity.ok(settingsService.getProfile(currentUser.getId()));
    }

    @PutMapping("/profile")
    public ResponseEntity<UserResponse> updateProfile(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody ProfileUpdateRequest request
    ) {
        return ResponseEntity.ok(settingsService.updateProfile(currentUser.getId(), request));
    }

    @PutMapping("/password")
    public ResponseEntity<MessageResponse> changePassword(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody PasswordChangeRequest request
    ) {
        settingsService.changePassword(currentUser.getId(), request);
        return ResponseEntity.ok(new MessageResponse("Password updated successfully."));
    }

    @GetMapping("/preferences")
    public ResponseEntity<PreferencesResponse> getPreferences(
            @AuthenticationPrincipal AuthenticatedUser currentUser
    ) {
        return ResponseEntity.ok(settingsService.getPreferences(currentUser.getId()));
    }

    @PutMapping("/preferences")
    public ResponseEntity<PreferencesResponse> updatePreferences(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody PreferencesRequest request
    ) {
        return ResponseEntity.ok(settingsService.updatePreferences(currentUser.getId(), request));
    }
}
