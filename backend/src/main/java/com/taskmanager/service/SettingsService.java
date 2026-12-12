package com.taskmanager.service;

import com.taskmanager.dto.auth.UserResponse;
import com.taskmanager.dto.settings.SettingsDtos.PasswordChangeRequest;
import com.taskmanager.dto.settings.SettingsDtos.PreferencesRequest;
import com.taskmanager.dto.settings.SettingsDtos.PreferencesResponse;
import com.taskmanager.dto.settings.SettingsDtos.ProfileUpdateRequest;
import com.taskmanager.entity.User;
import com.taskmanager.entity.UserPreference;
import com.taskmanager.exception.BadRequestException;
import com.taskmanager.exception.ResourceNotFoundException;
import com.taskmanager.mapper.EntityMapper;
import com.taskmanager.repository.UserPreferenceRepository;
import com.taskmanager.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SettingsService {

    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final PasswordEncoder passwordEncoder;
    private final EntityMapper mapper;

    public SettingsService(
            UserRepository userRepository,
            UserPreferenceRepository preferenceRepository,
            PasswordEncoder passwordEncoder,
            EntityMapper mapper
    ) {
        this.userRepository = userRepository;
        this.preferenceRepository = preferenceRepository;
        this.passwordEncoder = passwordEncoder;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public UserResponse getProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));
        return mapper.toUserResponse(user);
    }

    @Transactional
    public UserResponse updateProfile(Long userId, ProfileUpdateRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        user.setName(request.name().trim());
        if (request.role() != null && !request.role().isBlank()) {
            user.setRole(request.role().trim());
        }
        user.setBio(request.bio() != null ? request.bio().trim() : null);

        return mapper.toUserResponse(userRepository.save(user));
    }

    @Transactional
    public void changePassword(Long userId, PasswordChangeRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Current password is incorrect.");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    @Transactional
    public PreferencesResponse getPreferences(Long userId) {
        UserPreference preference = getOrCreatePreference(userId);
        return mapper.toPreferencesResponse(preference);
    }

    @Transactional
    public PreferencesResponse updatePreferences(Long userId, PreferencesRequest request) {
        UserPreference preference = getOrCreatePreference(userId);

        if (request.theme() != null) {
            preference.setTheme(request.theme());
        }
        if (request.emailNotifications() != null) {
            preference.setEmailNotifications(request.emailNotifications());
        }
        if (request.pushReminders() != null) {
            preference.setPushReminders(request.pushReminders());
        }
        if (request.overdueAlerts() != null) {
            preference.setOverdueAlerts(request.overdueAlerts());
        }
        if (request.dailyDigest() != null) {
            preference.setDailyDigest(request.dailyDigest());
        }
        if (request.defaultView() != null && !request.defaultView().isBlank()) {
            preference.setDefaultView(request.defaultView().trim().toUpperCase());
        }

        return mapper.toPreferencesResponse(preferenceRepository.save(preference));
    }

    private UserPreference getOrCreatePreference(Long userId) {
        return preferenceRepository.findByUserId(userId).orElseGet(() -> {
            User user = userRepository.findById(userId)
                    .orElseThrow(() -> new ResourceNotFoundException("User not found."));
            UserPreference created = new UserPreference();
            created.setUser(user);
            return preferenceRepository.save(created);
        });
    }
}
