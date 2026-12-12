package com.taskmanager.label;

import com.taskmanager.dto.label.LabelRequest;
import com.taskmanager.entity.Label;
import com.taskmanager.entity.User;
import com.taskmanager.repository.LabelRepository;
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
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LabelControllerTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private LabelRepository labelRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private User primaryUser;
    private User otherUser;
    private String primaryToken;
    private String otherToken;

    @BeforeEach
    void setUp() {
        primaryUser = createUser("Primary User");
        otherUser = createUser("Other User");
        primaryToken = jwtService.generateAccessToken(primaryUser.getId(), primaryUser.getEmail());
        otherToken = jwtService.generateAccessToken(otherUser.getId(), otherUser.getEmail());
    }

    @AfterEach
    void tearDown() {
        cleanupUser(primaryUser);
        cleanupUser(otherUser);
    }

    @Test
    void labelsEndpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/labels"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/labels")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LabelRequest("Bug", "#ef4444"))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(put("/api/v1/labels/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LabelRequest("Bug", "#ef4444"))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(delete("/api/v1/labels/1"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createAndGetLabelsReturnAlphabeticalOwnedLabels() throws Exception {
        mockMvc.perform(post("/api/v1/labels")
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LabelRequest("Zebra", null))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(notNullValue()))
                .andExpect(jsonPath("$.name").value("Zebra"))
                .andExpect(jsonPath("$.color").value("#8b5cf6"));

        mockMvc.perform(post("/api/v1/labels")
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LabelRequest("Alpha", "#ef4444"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.color").value("#ef4444"));

        createLabel(otherUser, "OtherUserLabel", "#10b981");

        mockMvc.perform(get("/api/v1/labels")
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[*].name", contains("Alpha", "Zebra")));
    }

    @Test
    void createLabelValidatesDuplicateNamePerUserAndInvalidInput() throws Exception {
        createLabel(primaryUser, "Backend", "#3b82f6");

        mockMvc.perform(post("/api/v1/labels")
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LabelRequest("backend", "#ef4444"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"));

        mockMvc.perform(post("/api/v1/labels")
                        .header("Authorization", "Bearer " + otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LabelRequest("Backend", "#ef4444"))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/labels")
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LabelRequest("  ", "bad-color"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.name").value(notNullValue()))
                .andExpect(jsonPath("$.fieldErrors.color").value(notNullValue()));
    }

    @Test
    void updateLabelUpdatesOwnedChecksConflictAndRejectsForeign() throws Exception {
        Label own = createLabel(primaryUser, "Feature", "#6366f1");
        createLabel(primaryUser, "Bug", "#ef4444");
        Label foreign = createLabel(otherUser, "Secret", "#10b981");

        mockMvc.perform(put("/api/v1/labels/{id}", own.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LabelRequest("Enhancement", "#22c55e"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(own.getId()))
                .andExpect(jsonPath("$.name").value("Enhancement"))
                .andExpect(jsonPath("$.color").value("#22c55e"));

        mockMvc.perform(put("/api/v1/labels/{id}", own.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LabelRequest("bug", "#22c55e"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));

        mockMvc.perform(put("/api/v1/labels/{id}", foreign.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LabelRequest("Hijack", "#22c55e"))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void deleteLabelDeletesOwnedAndRejectsForeignOrMissing() throws Exception {
        Label own = createLabel(primaryUser, "Temp", "#6366f1");
        Label foreign = createLabel(otherUser, "Keep", "#10b981");

        mockMvc.perform(delete("/api/v1/labels/{id}", own.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNoContent());

        assertThat(labelRepository.findById(own.getId())).isEmpty();

        mockMvc.perform(delete("/api/v1/labels/{id}", foreign.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        assertThat(labelRepository.findById(foreign.getId())).isPresent();

        mockMvc.perform(delete("/api/v1/labels/999999")
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound());
    }

    private User createUser(String name) {
        User user = new User();
        user.setName(name);
        user.setEmail("label-" + UUID.randomUUID() + "@example.com");
        user.setPasswordHash(passwordEncoder.encode("Password1!"));
        user.setRole("Product Lead");
        return userRepository.save(user);
    }

    private Label createLabel(User user, String name, String color) {
        Label label = new Label();
        label.setUser(user);
        label.setName(name);
        label.setColor(color);
        return labelRepository.save(label);
    }

    private void cleanupUser(User user) {
        if (user == null || user.getId() == null) {
            return;
        }
        labelRepository.deleteAll(labelRepository.findByUserIdOrderByNameAsc(user.getId()));
        userRepository.deleteById(user.getId());
    }
}
