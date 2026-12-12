package com.taskmanager.settings;

import com.taskmanager.dto.auth.UserResponse;
import com.taskmanager.dto.settings.SettingsDtos.PasswordChangeRequest;
import com.taskmanager.dto.settings.SettingsDtos.PreferencesRequest;
import com.taskmanager.dto.settings.SettingsDtos.PreferencesResponse;
import com.taskmanager.dto.settings.SettingsDtos.ProfileUpdateRequest;
import com.taskmanager.entity.ThemeMode;
import com.taskmanager.entity.User;
import com.taskmanager.entity.UserPreference;
import com.taskmanager.exception.BadRequestException;
import com.taskmanager.exception.ResourceNotFoundException;
import com.taskmanager.mapper.EntityMapper;
import com.taskmanager.repository.UserPreferenceRepository;
import com.taskmanager.repository.UserRepository;
import com.taskmanager.service.SettingsService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SettingsServiceTests {

    @Mock
    private UserRepository userRepository;

    @Mock
    private UserPreferenceRepository preferenceRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    private SettingsService settingsService;
    private User user;

    @BeforeEach
    void setUp() {
        settingsService = new SettingsService(
                userRepository,
                preferenceRepository,
                passwordEncoder,
                new EntityMapper()
        );
        user = new User();
        user.setId(1L);
        user.setName("Alex Morgan");
        user.setEmail("alex@example.com");
        user.setPasswordHash("hashed-old");
        user.setRole("Product Lead");
        user.setBio("Initial bio");
    }

    @Test
    void getProfileReturnsMappedUser() {
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));

        UserResponse response = settingsService.getProfile(1L);

        assertThat(response.id()).isEqualTo(1L);
        assertThat(response.name()).isEqualTo("Alex Morgan");
        assertThat(response.email()).isEqualTo("alex@example.com");
    }

    @Test
    void updateProfileTrimsAndSavesFields() {
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);

        UserResponse response = settingsService.updateProfile(
                1L,
                new ProfileUpdateRequest("  Jordan Lee  ", "  Staff Engineer  ", "  Updated bio  ")
        );

        assertThat(response.name()).isEqualTo("Jordan Lee");
        assertThat(response.role()).isEqualTo("Staff Engineer");
        assertThat(response.bio()).isEqualTo("Updated bio");
    }

    @Test
    void changePasswordSucceedsWhenCurrentPasswordMatches() {
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("oldPass123", "hashed-old")).thenReturn(true);
        when(passwordEncoder.encode("newPass123")).thenReturn("hashed-new");

        settingsService.changePassword(1L, new PasswordChangeRequest("oldPass123", "newPass123"));

        assertThat(user.getPasswordHash()).isEqualTo("hashed-new");
        verify(userRepository).save(user);
    }

    @Test
    void changePasswordThrowsBadRequestWhenCurrentPasswordIncorrect() {
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrongPass", "hashed-old")).thenReturn(false);

        assertThatThrownBy(() -> settingsService.changePassword(1L, new PasswordChangeRequest("wrongPass", "newPass123")))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("Current password is incorrect.");

        verify(userRepository, never()).save(any());
    }

    @Test
    void getPreferencesCreatesDefaultsWhenMissing() {
        when(preferenceRepository.findByUserId(1L)).thenReturn(Optional.empty());
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(preferenceRepository.save(any(UserPreference.class))).thenAnswer(inv -> inv.getArgument(0));

        PreferencesResponse response = settingsService.getPreferences(1L);

        assertThat(response.theme()).isEqualTo(ThemeMode.LIGHT);
        assertThat(response.emailNotifications()).isTrue();
        assertThat(response.pushReminders()).isTrue();
        assertThat(response.overdueAlerts()).isTrue();
        assertThat(response.dailyDigest()).isFalse();
        assertThat(response.defaultView()).isEqualTo("LIST");
    }

    @Test
    void updatePreferencesUpdatesProvidedFieldsAndNormalizesDefaultView() {
        UserPreference preference = new UserPreference();
        preference.setUser(user);

        when(preferenceRepository.findByUserId(1L)).thenReturn(Optional.of(preference));
        when(preferenceRepository.save(preference)).thenReturn(preference);

        PreferencesResponse response = settingsService.updatePreferences(
                1L,
                new PreferencesRequest(ThemeMode.DARK, false, null, false, true, "  kanban ")
        );

        assertThat(response.theme()).isEqualTo(ThemeMode.DARK);
        assertThat(response.emailNotifications()).isFalse();
        assertThat(response.pushReminders()).isTrue();
        assertThat(response.overdueAlerts()).isFalse();
        assertThat(response.dailyDigest()).isTrue();
        assertThat(response.defaultView()).isEqualTo("KANBAN");
    }

    @Test
    void getProfileThrowsWhenUserMissing() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> settingsService.getProfile(99L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("User not found.");
    }
}
