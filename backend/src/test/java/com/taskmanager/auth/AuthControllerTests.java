package com.taskmanager.auth;

import com.taskmanager.dto.auth.AuthResponse;
import com.taskmanager.dto.auth.ForgotPasswordRequest;
import com.taskmanager.dto.auth.LoginRequest;
import com.taskmanager.dto.auth.MessageResponse;
import com.taskmanager.dto.auth.RefreshTokenRequest;
import com.taskmanager.dto.auth.RegisterRequest;
import com.taskmanager.dto.auth.ResetPasswordRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AuthControllerTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void register_validRequest_returns201AndAuthResponse() throws Exception {
        RegisterRequest request = new RegisterRequest("Alice Smith", "alice@taskflow.app", "Password1!", "Product Lead");

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accessToken").value(notNullValue()))
                .andExpect(jsonPath("$.refreshToken").value(notNullValue()))
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.user.email").value("alice@taskflow.app"))
                .andExpect(jsonPath("$.user.name").value("Alice Smith"))
                .andExpect(jsonPath("$.user.role").value("Product Lead"));
    }

    @Test
    void register_duplicateEmail_returns409ConflictApiError() throws Exception {
        RegisterRequest first = new RegisterRequest("Alice Smith", "dup@taskflow.app", "Password1!", null);
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(first)))
                .andExpect(status().isCreated());

        RegisterRequest duplicate = new RegisterRequest("Alice Clone", "DUP@taskflow.app", "Password2!", null);
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(duplicate)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"))
                .andExpect(jsonPath("$.path").value("/api/v1/auth/register"))
                .andExpect(jsonPath("$.timestamp").value(notNullValue()));
    }

    @Test
    void register_invalidInput_returns400ValidationApiError() throws Exception {
        RegisterRequest invalid = new RegisterRequest("", "not-an-email", "123", null);

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalid)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.path").value("/api/v1/auth/register"))
                .andExpect(jsonPath("$.fieldErrors.name").value(notNullValue()))
                .andExpect(jsonPath("$.fieldErrors.email").value(notNullValue()))
                .andExpect(jsonPath("$.fieldErrors.password").value(notNullValue()));
    }

    @Test
    void login_validCredentials_returns200AndTokens() throws Exception {
        registerUser("Bob Jones", "bob@taskflow.app", "Password1!");

        LoginRequest login = new LoginRequest("bob@taskflow.app", "Password1!");
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(login)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").value(notNullValue()))
                .andExpect(jsonPath("$.refreshToken").value(notNullValue()))
                .andExpect(jsonPath("$.user.email").value("bob@taskflow.app"));
    }

    @Test
    void login_invalidPassword_returns401ApiError() throws Exception {
        registerUser("Bob Wrong", "bobwrong@taskflow.app", "Password1!");

        LoginRequest invalidLogin = new LoginRequest("bobwrong@taskflow.app", "WrongPass99!");
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidLogin)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.path").value("/api/v1/auth/login"));
    }

    @Test
    void refresh_validRefreshToken_returns200AndNewTokens() throws Exception {
        AuthResponse registered = registerUser("Carol Refresh", "carol@taskflow.app", "Password1!");

        RefreshTokenRequest refreshRequest = new RefreshTokenRequest(registered.refreshToken());
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(refreshRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").value(notNullValue()))
                .andExpect(jsonPath("$.refreshToken").value(notNullValue()))
                .andExpect(jsonPath("$.user.email").value("carol@taskflow.app"));
    }

    @Test
    void refresh_invalidToken_returns401ApiError() throws Exception {
        RefreshTokenRequest invalidRefresh = new RefreshTokenRequest("invalid.jwt.token");

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidRefresh)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"));
    }

    @Test
    void forgotAndResetPassword_flow_updatesPasswordAndAllowsLogin() throws Exception {
        registerUser("Dave Reset", "dave@taskflow.app", "OldPassword1!");

        MvcResult forgotResult = mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ForgotPasswordRequest("dave@taskflow.app"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value(notNullValue()))
                .andExpect(jsonPath("$.resetTokenPreview").value(notNullValue()))
                .andReturn();

        MessageResponse forgotResponse = objectMapper.readValue(
                forgotResult.getResponse().getContentAsString(),
                MessageResponse.class
        );
        String resetToken = forgotResponse.resetTokenPreview();

        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ResetPasswordRequest(resetToken, "NewPassword2!"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value(notNullValue()));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("dave@taskflow.app", "OldPassword1!"))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("dave@taskflow.app", "NewPassword2!"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").value(notNullValue()));
    }

    @Test
    void resetPassword_invalidToken_returns400ApiError() throws Exception {
        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ResetPasswordRequest("nonexistent-token", "NewPassword2!"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"));
    }

    @Test
    void login_malformedJson_returns400ApiError() throws Exception {
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{invalid-json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.path").value("/api/v1/auth/login"));
    }

    @Test
    void protectedEndpoint_withoutJwt_returns401StructuredApiError() throws Exception {
        mockMvc.perform(get("/actuator/info"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.message").value(notNullValue()))
                .andExpect(jsonPath("$.path").value("/actuator/info"))
                .andExpect(jsonPath("$.timestamp").value(notNullValue()));
    }

    @Test
    void protectedEndpoint_withValidJwt_returns200() throws Exception {
        AuthResponse registered = registerUser("Eve Jwt", "eve@taskflow.app", "Password1!");

        mockMvc.perform(get("/actuator/info")
                        .header("Authorization", "Bearer " + registered.accessToken()))
                .andExpect(status().isOk());
    }

    private AuthResponse registerUser(String name, String email, String password) throws Exception {
        RegisterRequest request = new RegisterRequest(name, email, password, null);
        MvcResult result = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readValue(result.getResponse().getContentAsString(), AuthResponse.class);
    }
}
