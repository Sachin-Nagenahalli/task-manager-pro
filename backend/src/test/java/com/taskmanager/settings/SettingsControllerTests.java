package com.taskmanager.settings;

import com.taskmanager.dto.settings.SettingsDtos.PasswordChangeRequest;
import com.taskmanager.dto.settings.SettingsDtos.PreferencesRequest;
import com.taskmanager.dto.settings.SettingsDtos.ProfileUpdateRequest;
import com.taskmanager.entity.ThemeMode;
import com.taskmanager.entity.User;
import com.taskmanager.repository.UserPreferenceRepository;
import com.taskmanager.repository.UserRepository;
import com.taskmanager.security.JwtService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SettingsControllerTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserPreferenceRepository preferenceRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private User user;
    private String token;

    @BeforeEach
    void setUp() {
        User created = new User();
        created.setName("Alex Morgan");
        created.setEmail("settings-" + UUID.randomUUID() + "@example.com");
        created.setPasswordHash(passwordEncoder.encode("Password1!"));
        created.setRole("Product Lead");
        created.setBio("Original bio");
        user = userRepository.save(created);
        token = jwtService.generateAccessToken(user.getId(), user.getEmail());
    }

    @AfterEach
    void tearDown() {
        if (user != null && user.getId() != null) {
            preferenceRepository.findByUserId(user.getId()).ifPresent(preferenceRepository::delete);
            userRepository.deleteById(user.getId());
        }
    }

    @Test
    void profileEndpointRequiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/settings/profile"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getProfileReturnsAuthenticatedUser() throws Exception {
        mockMvc.perform(get("/api/v1/settings/profile")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(user.getId()))
                .andExpect(jsonPath("$.name").value("Alex Morgan"))
                .andExpect(jsonPath("$.email").value(user.getEmail()))
                .andExpect(jsonPath("$.role").value("Product Lead"))
                .andExpect(jsonPath("$.bio").value("Original bio"));
    }

    @Test
    void updateProfileUpdatesAndValidatesPayload() throws Exception {
        ProfileUpdateRequest validRequest = new ProfileUpdateRequest(
                "  Jordan Lee  ",
                "  Engineering Manager  ",
                "  Building Task Manager Pro  "
        );

        mockMvc.perform(put("/api/v1/settings/profile")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Jordan Lee"))
                .andExpect(jsonPath("$.role").value("Engineering Manager"))
                .andExpect(jsonPath("$.bio").value("Building Task Manager Pro"));

        User updated = userRepository.findById(user.getId()).orElseThrow();
        assertThat(updated.getName()).isEqualTo("Jordan Lee");
        assertThat(updated.getRole()).isEqualTo("Engineering Manager");
        assertThat(updated.getBio()).isEqualTo("Building Task Manager Pro");

        ProfileUpdateRequest invalidRequest = new ProfileUpdateRequest("A", "Lead", "Bio");

        mockMvc.perform(put("/api/v1/settings/profile")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidRequest)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.name").exists());
    }

    @Test
    void changePasswordUpdatesHashAndRejectsInvalidRequests() throws Exception {
        PasswordChangeRequest wrongCurrent = new PasswordChangeRequest("WrongPassword!", "NewPassword1!");
        mockMvc.perform(put("/api/v1/settings/password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(wrongCurrent)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Current password is incorrect."));

        PasswordChangeRequest shortNew = new PasswordChangeRequest("Password1!", "123");
        mockMvc.perform(put("/api/v1/settings/password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(shortNew)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.newPassword").exists());

        PasswordChangeRequest valid = new PasswordChangeRequest("Password1!", "UpdatedPass1!");
        mockMvc.perform(put("/api/v1/settings/password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(valid)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Password updated successfully."));

        User reloaded = userRepository.findById(user.getId()).orElseThrow();
        assertThat(passwordEncoder.matches("UpdatedPass1!", reloaded.getPasswordHash())).isTrue();
    }

    @Test
    void getAndUpdatePreferencesCreatesDefaultsAndPersistsChanges() throws Exception {
        mockMvc.perform(get("/api/v1/settings/preferences")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme").value("LIGHT"))
                .andExpect(jsonPath("$.emailNotifications").value(true))
                .andExpect(jsonPath("$.pushReminders").value(true))
                .andExpect(jsonPath("$.overdueAlerts").value(true))
                .andExpect(jsonPath("$.dailyDigest").value(false))
                .andExpect(jsonPath("$.defaultView").value("LIST"));

        PreferencesRequest fullUpdate = new PreferencesRequest(
                ThemeMode.DARK,
                false,
                false,
                true,
                true,
                "  kanban "
        );

        mockMvc.perform(put("/api/v1/settings/preferences")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(fullUpdate)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme").value("DARK"))
                .andExpect(jsonPath("$.emailNotifications").value(false))
                .andExpect(jsonPath("$.pushReminders").value(false))
                .andExpect(jsonPath("$.overdueAlerts").value(true))
                .andExpect(jsonPath("$.dailyDigest").value(true))
                .andExpect(jsonPath("$.defaultView").value("KANBAN"));

        PreferencesRequest partialUpdate = new PreferencesRequest(
                ThemeMode.SYSTEM,
                null,
                null,
                null,
                null,
                null
        );

        mockMvc.perform(put("/api/v1/settings/preferences")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(partialUpdate)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme").value("SYSTEM"))
                .andExpect(jsonPath("$.emailNotifications").value(false))
                .andExpect(jsonPath("$.dailyDigest").value(true))
                .andExpect(jsonPath("$.defaultView").value("KANBAN"));
    }
}
