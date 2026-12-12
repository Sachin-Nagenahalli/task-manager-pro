package com.taskmanager.habit;

import com.taskmanager.dto.habit.HabitLogRequest;
import com.taskmanager.dto.habit.HabitRequest;
import com.taskmanager.entity.Habit;
import com.taskmanager.entity.HabitFrequency;
import com.taskmanager.entity.User;
import com.taskmanager.repository.HabitRepository;
import com.taskmanager.repository.UserRepository;
import com.taskmanager.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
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
@Transactional
class HabitControllerTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private HabitRepository habitRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private User primaryUser;
    private User otherUser;
    private String primaryToken;

    @BeforeEach
    void setUp() {
        primaryUser = createUser("Primary User");
        otherUser = createUser("Other User");
        primaryToken = jwtService.generateAccessToken(primaryUser.getId(), primaryUser.getEmail());
    }

    @Test
    void habitsEndpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/habits"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(post("/api/v1/habits")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new HabitRequest("Read", null, HabitFrequency.DAILY, 1, "#6366f1"))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/habits/1/logs"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createHabitReturns201AndValidatesPayload() throws Exception {
        HabitRequest valid = new HabitRequest("Morning Run", "30 mins outdoors", HabitFrequency.DAILY, 1, "#10b981");

        mockMvc.perform(post("/api/v1/habits")
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(valid)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(notNullValue()))
                .andExpect(jsonPath("$.name").value("Morning Run"))
                .andExpect(jsonPath("$.description").value("30 mins outdoors"))
                .andExpect(jsonPath("$.frequency").value("DAILY"))
                .andExpect(jsonPath("$.targetCount").value(1))
                .andExpect(jsonPath("$.color").value("#10b981"))
                .andExpect(jsonPath("$.currentStreak").value(0))
                .andExpect(jsonPath("$.longestStreak").value(0))
                .andExpect(jsonPath("$.completedToday").value(false));

        HabitRequest invalid = new HabitRequest("", null, HabitFrequency.DAILY, 0, "not-a-color");

        mockMvc.perform(post("/api/v1/habits")
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalid)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.name").value(notNullValue()))
                .andExpect(jsonPath("$.fieldErrors.targetCount").value(notNullValue()))
                .andExpect(jsonPath("$.fieldErrors.color").value(notNullValue()));
    }

    @Test
    void getHabitsReturnsOnlyOwnedHabits() throws Exception {
        createHabitEntity(primaryUser, "Read Books", HabitFrequency.DAILY, 1);
        createHabitEntity(otherUser, "Other Habit", HabitFrequency.WEEKLY, 3);

        mockMvc.perform(get("/api/v1/habits")
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].name").value("Read Books"));
    }

    @Test
    void updateHabitUpdatesOwnedAndReturns404ForForeignOrMissing() throws Exception {
        Habit own = createHabitEntity(primaryUser, "Hydrate", HabitFrequency.DAILY, 4);
        Habit foreign = createHabitEntity(otherUser, "Foreign Habit", HabitFrequency.DAILY, 1);

        HabitRequest update = new HabitRequest("Drink Water", "8 cups daily", HabitFrequency.WEEKLY, 8, "#06b6d4");

        mockMvc.perform(put("/api/v1/habits/{id}", own.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(update)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(own.getId()))
                .andExpect(jsonPath("$.name").value("Drink Water"))
                .andExpect(jsonPath("$.frequency").value("WEEKLY"))
                .andExpect(jsonPath("$.targetCount").value(8))
                .andExpect(jsonPath("$.color").value("#06b6d4"));

        mockMvc.perform(put("/api/v1/habits/{id}", foreign.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(update)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        mockMvc.perform(put("/api/v1/habits/{id}", 999999L)
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(update)))
                .andExpect(status().isNotFound());
    }

    @Test
    void logHabitAndGetHabitLogsTracksStreakAndReturnsNewestFirstHistory() throws Exception {
        Habit own = createHabitEntity(primaryUser, "Meditate", HabitFrequency.DAILY, 1);
        Habit foreign = createHabitEntity(otherUser, "Foreign Meditate", HabitFrequency.DAILY, 1);

        LocalDate today = LocalDate.now();
        LocalDate yesterday = today.minusDays(1);

        mockMvc.perform(post("/api/v1/habits/{id}/logs", own.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new HabitLogRequest(yesterday, 1, "Yesterday session"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currentStreak").value(1))
                .andExpect(jsonPath("$.longestStreak").value(1))
                .andExpect(jsonPath("$.completedToday").value(false));

        mockMvc.perform(post("/api/v1/habits/{id}/logs", own.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new HabitLogRequest(today, 1, "Today session"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currentStreak").value(2))
                .andExpect(jsonPath("$.longestStreak").value(2))
                .andExpect(jsonPath("$.completedToday").value(true))
                .andExpect(jsonPath("$.recentLogs", hasSize(2)));

        mockMvc.perform(get("/api/v1/habits/{id}/logs", own.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].logDate").value(today.toString()))
                .andExpect(jsonPath("$[0].notes").value("Today session"))
                .andExpect(jsonPath("$[1].logDate").value(yesterday.toString()))
                .andExpect(jsonPath("$[1].notes").value("Yesterday session"));

        mockMvc.perform(post("/api/v1/habits/{id}/logs", foreign.getId())
                        .header("Authorization", "Bearer " + primaryToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new HabitLogRequest(today, 1, null))))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/v1/habits/{id}/logs", foreign.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteHabitDeletesOwnedAndReturns404ForForeignOrMissing() throws Exception {
        Habit own = createHabitEntity(primaryUser, "Journal", HabitFrequency.DAILY, 1);
        Habit foreign = createHabitEntity(otherUser, "Other Journal", HabitFrequency.DAILY, 1);

        mockMvc.perform(delete("/api/v1/habits/{id}", own.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNoContent());

        assertThat(habitRepository.findById(own.getId())).isEmpty();

        mockMvc.perform(delete("/api/v1/habits/{id}", foreign.getId())
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        assertThat(habitRepository.findById(foreign.getId())).isPresent();

        mockMvc.perform(delete("/api/v1/habits/{id}", 999999L)
                        .header("Authorization", "Bearer " + primaryToken))
                .andExpect(status().isNotFound());
    }

    private User createUser(String name) {
        User user = new User();
        user.setName(name);
        user.setEmail("habit-" + UUID.randomUUID() + "@example.com");
        user.setPasswordHash(passwordEncoder.encode("Password1!"));
        user.setRole("Product Lead");
        return userRepository.save(user);
    }

    private Habit createHabitEntity(User user, String name, HabitFrequency frequency, int targetCount) {
        Habit habit = new Habit();
        habit.setUser(user);
        habit.setName(name);
        habit.setFrequency(frequency);
        habit.setTargetCount(targetCount);
        habit.setColor("#6366f1");
        return habitRepository.save(habit);
    }
}
