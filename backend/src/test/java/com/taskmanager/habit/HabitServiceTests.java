package com.taskmanager.habit;

import com.taskmanager.dto.habit.HabitLogRequest;
import com.taskmanager.dto.habit.HabitLogResponse;
import com.taskmanager.dto.habit.HabitRequest;
import com.taskmanager.dto.habit.HabitResponse;
import com.taskmanager.entity.Habit;
import com.taskmanager.entity.HabitFrequency;
import com.taskmanager.entity.HabitLog;
import com.taskmanager.entity.User;
import com.taskmanager.exception.ResourceNotFoundException;
import com.taskmanager.mapper.EntityMapper;
import com.taskmanager.repository.HabitLogRepository;
import com.taskmanager.repository.HabitRepository;
import com.taskmanager.repository.UserRepository;
import com.taskmanager.service.ActivityLogService;
import com.taskmanager.service.HabitService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class HabitServiceTests {

    @Mock
    private HabitRepository habitRepository;

    @Mock
    private HabitLogRepository habitLogRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ActivityLogService activityLogService;

    private HabitService habitService;
    private User user;

    @BeforeEach
    void setUp() {
        habitService = new HabitService(
                habitRepository,
                habitLogRepository,
                userRepository,
                activityLogService,
                new EntityMapper()
        );
        user = new User();
        user.setId(1L);
        user.setName("Alex Morgan");
        user.setEmail("alex@example.com");
    }

    @Test
    void getHabitsReturnsHabitsWithCompletedTodayAndRecentLogs() {
        Habit habit = buildHabit(10L, "Morning Run", HabitFrequency.DAILY, 1, 2, 4);
        HabitLog todayLog = buildLog(100L, habit, LocalDate.now(), 1, "5k");
        HabitLog yesterdayLog = buildLog(99L, habit, LocalDate.now().minusDays(1), 1, "3k");

        when(habitRepository.findByUserIdOrderByCreatedAtDesc(1L)).thenReturn(List.of(habit));
        when(habitLogRepository.findByHabitIdOrderByLogDateDesc(10L)).thenReturn(List.of(todayLog, yesterdayLog));

        List<HabitResponse> responses = habitService.getHabits(1L);

        assertThat(responses).hasSize(1);
        HabitResponse response = responses.getFirst();
        assertThat(response.id()).isEqualTo(10L);
        assertThat(response.name()).isEqualTo("Morning Run");
        assertThat(response.completedToday()).isTrue();
        assertThat(response.recentLogs()).hasSize(2);
        assertThat(response.recentLogs().getFirst().logDate()).isEqualTo(LocalDate.now());
    }

    @Test
    void createHabitAppliesDefaultsAndRecordsActivity() {
        HabitRequest request = new HabitRequest("  Read 20 Pages  ", "  Fiction or tech  ", null, null, "  ");

        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(habitRepository.save(any(Habit.class))).thenAnswer(invocation -> {
            Habit saved = invocation.getArgument(0);
            saved.setId(25L);
            return saved;
        });

        HabitResponse response = habitService.createHabit(1L, request);

        assertThat(response.id()).isEqualTo(25L);
        assertThat(response.name()).isEqualTo("Read 20 Pages");
        assertThat(response.description()).isEqualTo("Fiction or tech");
        assertThat(response.frequency()).isEqualTo(HabitFrequency.DAILY);
        assertThat(response.targetCount()).isEqualTo(1);
        assertThat(response.color()).isEqualTo("#6366f1");
        assertThat(response.completedToday()).isFalse();
        assertThat(response.recentLogs()).isEmpty();
        verify(activityLogService).record(user, "HABIT", 25L, "CREATED", "Created habit \"Read 20 Pages\"");
    }

    @Test
    void createHabitThrowsWhenUserMissing() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> habitService.createHabit(99L, new HabitRequest("Meditate", null, HabitFrequency.DAILY, 1, "#10b981")))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("User not found.");
    }

    @Test
    void updateHabitUpdatesOwnedHabitAndReturnsLogs() {
        Habit existing = buildHabit(15L, "Hydrate", HabitFrequency.DAILY, 4, 1, 3);
        HabitLog log = buildLog(201L, existing, LocalDate.now(), 4, "Done");

        when(habitRepository.findByIdAndUserId(15L, 1L)).thenReturn(Optional.of(existing));
        when(habitRepository.save(existing)).thenReturn(existing);
        when(habitLogRepository.findByHabitIdOrderByLogDateDesc(15L)).thenReturn(List.of(log));

        HabitRequest request = new HabitRequest("  Drink Water  ", "  8 glasses  ", HabitFrequency.WEEKLY, 8, "#06b6d4");
        HabitResponse response = habitService.updateHabit(1L, 15L, request);

        assertThat(response.name()).isEqualTo("Drink Water");
        assertThat(response.description()).isEqualTo("8 glasses");
        assertThat(response.frequency()).isEqualTo(HabitFrequency.WEEKLY);
        assertThat(response.targetCount()).isEqualTo(8);
        assertThat(response.color()).isEqualTo("#06b6d4");
        assertThat(response.completedToday()).isFalse();
        assertThat(response.recentLogs()).hasSize(1);
    }

    @Test
    void updateHabitThrowsWhenNotOwnedOrMissing() {
        when(habitRepository.findByIdAndUserId(404L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> habitService.updateHabit(1L, 404L, new HabitRequest("Walk", null, null, null, null)))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Habit not found.");
    }

    @Test
    void deleteHabitDeletesOwnedHabit() {
        Habit existing = buildHabit(18L, "Stretch", HabitFrequency.DAILY, 1, 0, 0);
        when(habitRepository.findByIdAndUserId(18L, 1L)).thenReturn(Optional.of(existing));

        habitService.deleteHabit(1L, 18L);

        verify(habitRepository).delete(existing);
    }

    @Test
    void deleteHabitThrowsWhenMissing() {
        when(habitRepository.findByIdAndUserId(18L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> habitService.deleteHabit(1L, 18L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Habit not found.");

        verify(habitRepository, never()).delete(any());
    }

    @Test
    void getHabitLogsReturnsLogsOrderedNewestFirst() {
        Habit existing = buildHabit(30L, "Journal", HabitFrequency.DAILY, 1, 2, 2);
        LocalDate today = LocalDate.now();
        HabitLog newest = buildLog(2L, existing, today, 1, "Today entry");
        HabitLog older = buildLog(1L, existing, today.minusDays(1), 1, "Yesterday entry");

        when(habitRepository.findByIdAndUserId(30L, 1L)).thenReturn(Optional.of(existing));
        when(habitLogRepository.findByHabitIdOrderByLogDateDesc(30L)).thenReturn(List.of(newest, older));

        List<HabitLogResponse> logs = habitService.getHabitLogs(1L, 30L);

        assertThat(logs).hasSize(2);
        assertThat(logs.get(0).id()).isEqualTo(2L);
        assertThat(logs.get(0).logDate()).isEqualTo(today);
        assertThat(logs.get(0).notes()).isEqualTo("Today entry");
        assertThat(logs.get(1).id()).isEqualTo(1L);
        assertThat(logs.get(1).logDate()).isEqualTo(today.minusDays(1));
    }

    @Test
    void getHabitLogsThrowsWhenHabitMissingOrForeign() {
        when(habitRepository.findByIdAndUserId(99L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> habitService.getHabitLogs(1L, 99L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Habit not found.");
    }

    @Test
    void logHabitCalculatesConsecutiveStreakAndUpdatesLongestStreak() {
        LocalDate today = LocalDate.now();
        Habit habit = buildHabit(40L, "Code Kata", HabitFrequency.DAILY, 2, 0, 2);
        HabitLog todayLog = buildLog(3L, habit, today, 2, "Solved two");
        HabitLog yesterdayLog = buildLog(2L, habit, today.minusDays(1), 2, "Solved two");
        HabitLog twoDaysAgoLog = buildLog(1L, habit, today.minusDays(2), 3, "Extra");

        when(habitRepository.findByIdAndUserId(40L, 1L)).thenReturn(Optional.of(habit));
        when(habitLogRepository.findByHabitIdAndLogDate(40L, today)).thenReturn(Optional.empty());
        when(habitLogRepository.save(any(HabitLog.class))).thenAnswer(inv -> inv.getArgument(0));
        when(habitLogRepository.findByHabitIdOrderByLogDateDesc(40L)).thenReturn(List.of(todayLog, yesterdayLog, twoDaysAgoLog));
        when(habitRepository.save(habit)).thenReturn(habit);

        HabitResponse response = habitService.logHabit(1L, 40L, new HabitLogRequest(today, 2, "  Solved two  "));

        assertThat(response.currentStreak()).isEqualTo(3);
        assertThat(response.longestStreak()).isEqualTo(3);
        assertThat(response.completedToday()).isTrue();

        ArgumentCaptor<HabitLog> logCaptor = ArgumentCaptor.forClass(HabitLog.class);
        verify(habitLogRepository).save(logCaptor.capture());
        assertThat(logCaptor.getValue().getNotes()).isEqualTo("Solved two");
        verify(activityLogService).record(user, "HABIT", 40L, "LOGGED", "Logged progress for \"Code Kata\"");
    }

    @Test
    void logHabitUpdatesExistingDateAndKeepsHigherLongestStreak() {
        LocalDate today = LocalDate.now();
        Habit habit = buildHabit(41L, "Deep Work", HabitFrequency.DAILY, 3, 5, 5);
        HabitLog existingTodayLog = buildLog(10L, habit, today, 3, "Old note");

        when(habitRepository.findByIdAndUserId(41L, 1L)).thenReturn(Optional.of(habit));
        when(habitLogRepository.findByHabitIdAndLogDate(41L, today)).thenReturn(Optional.of(existingTodayLog));
        when(habitLogRepository.save(existingTodayLog)).thenReturn(existingTodayLog);
        when(habitLogRepository.findByHabitIdOrderByLogDateDesc(41L)).thenReturn(List.of(existingTodayLog));
        when(habitRepository.save(habit)).thenReturn(habit);

        HabitResponse response = habitService.logHabit(1L, 41L, new HabitLogRequest(today, 1, "Partial"));

        assertThat(existingTodayLog.getCompletedCount()).isEqualTo(1);
        assertThat(existingTodayLog.getNotes()).isEqualTo("Partial");
        assertThat(response.currentStreak()).isEqualTo(0);
        assertThat(response.longestStreak()).isEqualTo(5);
        assertThat(response.completedToday()).isFalse();
    }

    @Test
    void logHabitWithNullRequestDefaultsToTodayAndTargetCount() {
        LocalDate today = LocalDate.now();
        Habit habit = buildHabit(42L, "Meditate", HabitFrequency.DAILY, 2, 0, 0);
        HabitLog savedLog = buildLog(20L, habit, today, 2, null);

        when(habitRepository.findByIdAndUserId(42L, 1L)).thenReturn(Optional.of(habit));
        when(habitLogRepository.findByHabitIdAndLogDate(42L, today)).thenReturn(Optional.empty());
        when(habitLogRepository.save(any(HabitLog.class))).thenReturn(savedLog);
        when(habitLogRepository.findByHabitIdOrderByLogDateDesc(42L)).thenReturn(List.of(savedLog));
        when(habitRepository.save(habit)).thenReturn(habit);

        HabitResponse response = habitService.logHabit(1L, 42L, null);

        assertThat(response.currentStreak()).isEqualTo(1);
        assertThat(response.longestStreak()).isEqualTo(1);
        assertThat(response.completedToday()).isTrue();
    }

    @Test
    void logHabitThrowsWhenHabitMissingOrForeign() {
        when(habitRepository.findByIdAndUserId(99L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> habitService.logHabit(1L, 99L, new HabitLogRequest(LocalDate.now(), 1, null)))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Habit not found.");
    }

    private Habit buildHabit(Long id, String name, HabitFrequency frequency, int targetCount, int currentStreak, int longestStreak) {
        Habit habit = new Habit();
        habit.setId(id);
        habit.setUser(user);
        habit.setName(name);
        habit.setFrequency(frequency);
        habit.setTargetCount(targetCount);
        habit.setColor("#6366f1");
        habit.setCurrentStreak(currentStreak);
        habit.setLongestStreak(longestStreak);
        return habit;
    }

    private HabitLog buildLog(Long id, Habit habit, LocalDate date, int completedCount, String notes) {
        HabitLog log = new HabitLog();
        log.setId(id);
        log.setHabit(habit);
        log.setLogDate(date);
        log.setCompletedCount(completedCount);
        log.setNotes(notes);
        return log;
    }
}
