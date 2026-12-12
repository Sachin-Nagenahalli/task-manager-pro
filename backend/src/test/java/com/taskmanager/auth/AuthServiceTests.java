package com.taskmanager.auth;

import com.taskmanager.config.AppProperties;
import com.taskmanager.dto.auth.AuthResponse;
import com.taskmanager.dto.auth.ForgotPasswordRequest;
import com.taskmanager.dto.auth.LoginRequest;
import com.taskmanager.dto.auth.MessageResponse;
import com.taskmanager.dto.auth.RefreshTokenRequest;
import com.taskmanager.dto.auth.RegisterRequest;
import com.taskmanager.dto.auth.ResetPasswordRequest;
import com.taskmanager.entity.User;
import com.taskmanager.entity.UserPreference;
import com.taskmanager.exception.BadRequestException;
import com.taskmanager.exception.ConflictException;
import com.taskmanager.exception.UnauthorizedException;
import com.taskmanager.mapper.EntityMapper;
import com.taskmanager.repository.UserPreferenceRepository;
import com.taskmanager.repository.UserRepository;
import com.taskmanager.security.JwtService;
import com.taskmanager.service.AuthService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTests {

    @Mock
    private UserRepository userRepository;

    @Mock
    private UserPreferenceRepository preferenceRepository;

    private PasswordEncoder passwordEncoder;
    private JwtService jwtService;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        AppProperties appProperties = new AppProperties();
        appProperties.getJwt().setSecret("test-jwt-secret-key-with-at-least-64-characters-for-hs256-signing-0001");
        appProperties.getJwt().setAccessExpirationMs(900_000L);
        appProperties.getJwt().setRefreshExpirationMs(604_800_000L);

        passwordEncoder = new BCryptPasswordEncoder();
        jwtService = new JwtService(appProperties);
        authService = new AuthService(
                userRepository,
                preferenceRepository,
                passwordEncoder,
                jwtService,
                appProperties,
                new EntityMapper()
        );
    }

    @Test
    void register_createsUserAndDefaultPreferenceAndIssuesJwtTokens() {
        RegisterRequest request = new RegisterRequest("  Jane Doe  ", "Jane.Doe@Example.COM ", "Password123!", "Engineering Lead");
        when(userRepository.existsByEmailIgnoreCase("jane.doe@example.com")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User user = invocation.getArgument(0);
            user.setId(42L);
            return user;
        });

        AuthResponse response = authService.register(request);

        assertNotNull(response.accessToken());
        assertNotNull(response.refreshToken());
        assertEquals("Bearer", response.tokenType());
        assertEquals(900_000L, response.expiresInMs());
        assertEquals(42L, response.user().id());
        assertEquals("Jane Doe", response.user().name());
        assertEquals("jane.doe@example.com", response.user().email());
        assertEquals("Engineering Lead", response.user().role());
        assertTrue(jwtService.isAccessTokenValid(response.accessToken()));
        assertTrue(jwtService.isRefreshTokenValid(response.refreshToken()));

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertTrue(passwordEncoder.matches("Password123!", userCaptor.getValue().getPasswordHash()));

        ArgumentCaptor<UserPreference> prefCaptor = ArgumentCaptor.forClass(UserPreference.class);
        verify(preferenceRepository).save(prefCaptor.capture());
        assertEquals(42L, prefCaptor.getValue().getUser().getId());
    }

    @Test
    void register_withBlankRole_fallsBackToDefaultMemberRole() {
        RegisterRequest request = new RegisterRequest("John Doe", "john@example.com", "Secret123", "   ");
        when(userRepository.existsByEmailIgnoreCase("john@example.com")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User user = invocation.getArgument(0);
            user.setId(1L);
            return user;
        });

        AuthResponse response = authService.register(request);

        assertEquals("Productivity Member", response.user().role());
    }

    @Test
    void register_duplicateEmail_throwsConflictException() {
        RegisterRequest request = new RegisterRequest("Jane", "dup@example.com", "Password123!", null);
        when(userRepository.existsByEmailIgnoreCase("dup@example.com")).thenReturn(true);

        assertThrows(ConflictException.class, () -> authService.register(request));
    }

    @Test
    void login_validCredentials_returnsTokens() {
        User user = createUser(7L, "alex@example.com", "Password123!");
        when(userRepository.findByEmailIgnoreCase("alex@example.com")).thenReturn(Optional.of(user));

        AuthResponse response = authService.login(new LoginRequest("  ALEX@example.com ", "Password123!"));

        assertNotNull(response.accessToken());
        assertNotNull(response.refreshToken());
        assertEquals("alex@example.com", response.user().email());
    }

    @Test
    void login_unknownEmail_throwsUnauthorizedException() {
        when(userRepository.findByEmailIgnoreCase("missing@example.com")).thenReturn(Optional.empty());

        assertThrows(UnauthorizedException.class,
                () -> authService.login(new LoginRequest("missing@example.com", "Password123!")));
    }

    @Test
    void login_wrongPassword_throwsUnauthorizedException() {
        User user = createUser(7L, "alex@example.com", "Password123!");
        when(userRepository.findByEmailIgnoreCase("alex@example.com")).thenReturn(Optional.of(user));

        assertThrows(UnauthorizedException.class,
                () -> authService.login(new LoginRequest("alex@example.com", "WrongPassword!")));
    }

    @Test
    void refresh_validRefreshToken_returnsNewTokens() {
        User user = createUser(9L, "refresh@example.com", "Password123!");
        String refreshToken = jwtService.generateRefreshToken(user.getId(), user.getEmail());
        when(userRepository.findByEmailIgnoreCase("refresh@example.com")).thenReturn(Optional.of(user));

        AuthResponse response = authService.refresh(new RefreshTokenRequest(refreshToken));

        assertTrue(jwtService.isAccessTokenValid(response.accessToken()));
        assertTrue(jwtService.isRefreshTokenValid(response.refreshToken()));
        assertEquals("refresh@example.com", response.user().email());
    }

    @Test
    void refresh_usingAccessTokenInsteadOfRefreshToken_throwsUnauthorizedException() {
        String accessToken = jwtService.generateAccessToken(9L, "refresh@example.com");

        assertThrows(UnauthorizedException.class,
                () -> authService.refresh(new RefreshTokenRequest(accessToken)));
    }

    @Test
    void refresh_malformedToken_throwsUnauthorizedException() {
        assertThrows(UnauthorizedException.class,
                () -> authService.refresh(new RefreshTokenRequest("not-a-valid-jwt")));
    }

    @Test
    void forgotPassword_existingUser_generatesResetTokenAndReturnsPreview() {
        User user = createUser(12L, "forgot@example.com", "OldPass123!");
        when(userRepository.findByEmailIgnoreCase("forgot@example.com")).thenReturn(Optional.of(user));

        MessageResponse response = authService.forgotPassword(new ForgotPasswordRequest("FORGOT@example.com"));

        assertNotNull(response.resetTokenPreview());
        assertEquals(response.resetTokenPreview(), user.getResetToken());
        assertNotNull(user.getResetTokenExpiresAt());
        verify(userRepository).save(user);
    }

    @Test
    void forgotPassword_unknownEmail_returnsGenericMessageWithoutToken() {
        when(userRepository.findByEmailIgnoreCase("nobody@example.com")).thenReturn(Optional.empty());

        MessageResponse response = authService.forgotPassword(new ForgotPasswordRequest("nobody@example.com"));

        assertNotNull(response.message());
        assertNull(response.resetTokenPreview());
    }

    @Test
    void resetPassword_validToken_updatesPasswordAndClearsResetFields() {
        User user = createUser(15L, "reset@example.com", "OldPass123!");
        String oldHash = user.getPasswordHash();
        user.setResetToken("valid-reset-token");
        user.setResetTokenExpiresAt(Instant.now().plus(15, ChronoUnit.MINUTES));
        when(userRepository.findByResetToken("valid-reset-token")).thenReturn(Optional.of(user));

        MessageResponse response = authService.resetPassword(new ResetPasswordRequest("valid-reset-token", "NewPass456!"));

        assertNotNull(response.message());
        assertNotEquals(oldHash, user.getPasswordHash());
        assertTrue(passwordEncoder.matches("NewPass456!", user.getPasswordHash()));
        assertNull(user.getResetToken());
        assertNull(user.getResetTokenExpiresAt());
        verify(userRepository).save(user);
    }

    @Test
    void resetPassword_unknownToken_throwsBadRequestException() {
        when(userRepository.findByResetToken("bad-token")).thenReturn(Optional.empty());

        assertThrows(BadRequestException.class,
                () -> authService.resetPassword(new ResetPasswordRequest("bad-token", "NewPass456!")));
    }

    @Test
    void resetPassword_expiredToken_throwsBadRequestException() {
        User user = createUser(15L, "expired@example.com", "OldPass123!");
        user.setResetToken("expired-token");
        user.setResetTokenExpiresAt(Instant.now().minus(1, ChronoUnit.MINUTES));
        when(userRepository.findByResetToken("expired-token")).thenReturn(Optional.of(user));

        assertThrows(BadRequestException.class,
                () -> authService.resetPassword(new ResetPasswordRequest("expired-token", "NewPass456!")));
    }

    private User createUser(Long id, String email, String rawPassword) {
        User user = new User();
        user.setId(id);
        user.setName("Test User");
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setRole("Productivity Member");
        return user;
    }
}
