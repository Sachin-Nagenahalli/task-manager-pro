package com.taskmanager.service;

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
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class HabitService {

    private final HabitRepository habitRepository;
    private final HabitLogRepository habitLogRepository;
    private final UserRepository userRepository;
    private final ActivityLogService activityLogService;
    private final EntityMapper mapper;

    public HabitService(
            HabitRepository habitRepository,
            HabitLogRepository habitLogRepository,
            UserRepository userRepository,
            ActivityLogService activityLogService,
            EntityMapper mapper
    ) {
        this.habitRepository = habitRepository;
        this.habitLogRepository = habitLogRepository;
        this.userRepository = userRepository;
        this.activityLogService = activityLogService;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public List<HabitResponse> getHabits(Long userId) {
        return habitRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(habit -> mapper.toHabitResponse(habit, habitLogRepository.findByHabitIdOrderByLogDateDesc(habit.getId())))
                .toList();
    }

    @Transactional
    public HabitResponse createHabit(Long userId, HabitRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        Habit habit = new Habit();
        habit.setUser(user);
        habit.setName(request.name().trim());
        habit.setDescription(request.description() != null ? request.description().trim() : null);
        habit.setFrequency(request.frequency() != null ? request.frequency() : HabitFrequency.DAILY);
        habit.setTargetCount(request.targetCount() != null ? request.targetCount() : 1);
        habit.setColor(request.color() != null && !request.color().isBlank() ? request.color().trim() : "#6366f1");

        Habit saved = habitRepository.save(habit);
        activityLogService.record(user, "HABIT", saved.getId(), "CREATED", "Created habit \"" + saved.getName() + "\"");
        return mapper.toHabitResponse(saved, List.of());
    }

    @Transactional
    public HabitResponse updateHabit(Long userId, Long habitId, HabitRequest request) {
        Habit habit = habitRepository.findByIdAndUserId(habitId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Habit not found."));

        habit.setName(request.name().trim());
        habit.setDescription(request.description() != null ? request.description().trim() : null);
        if (request.frequency() != null) {
            habit.setFrequency(request.frequency());
        }
        if (request.targetCount() != null) {
            habit.setTargetCount(request.targetCount());
        }
        if (request.color() != null && !request.color().isBlank()) {
            habit.setColor(request.color().trim());
        }

        Habit saved = habitRepository.save(habit);
        List<HabitLog> logs = habitLogRepository.findByHabitIdOrderByLogDateDesc(saved.getId());
        return mapper.toHabitResponse(saved, logs);
    }

    @Transactional
    public void deleteHabit(Long userId, Long habitId) {
        Habit habit = habitRepository.findByIdAndUserId(habitId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Habit not found."));
        habitRepository.delete(habit);
    }

    @Transactional(readOnly = true)
    public List<HabitLogResponse> getHabitLogs(Long userId, Long habitId) {
        Habit habit = habitRepository.findByIdAndUserId(habitId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Habit not found."));
        return habitLogRepository.findByHabitIdOrderByLogDateDesc(habit.getId())
                .stream()
                .map(log -> new HabitLogResponse(
                        log.getId(),
                        log.getLogDate(),
                        log.getCompletedCount(),
                        log.getNotes(),
                        log.getCreatedAt()
                ))
                .toList();
    }

    @Transactional
    public HabitResponse logHabit(Long userId, Long habitId, HabitLogRequest request) {
        Habit habit = habitRepository.findByIdAndUserId(habitId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Habit not found."));

        HabitLogRequest safeRequest = request != null ? request : new HabitLogRequest(null, null, null);
        LocalDate date = safeRequest.logDate() != null ? safeRequest.logDate() : LocalDate.now();
        int count = safeRequest.completedCount() != null ? safeRequest.completedCount() : habit.getTargetCount();

        HabitLog log = habitLogRepository.findByHabitIdAndLogDate(habit.getId(), date)
                .orElseGet(() -> {
                    HabitLog created = new HabitLog();
                    created.setHabit(habit);
                    created.setLogDate(date);
                    return created;
                });

        log.setCompletedCount(count);
        log.setNotes(safeRequest.notes() != null ? safeRequest.notes().trim() : null);
        habitLogRepository.save(log);

        List<HabitLog> allLogs = habitLogRepository.findByHabitIdOrderByLogDateDesc(habit.getId());
        int currentStreak = calculateStreak(habit, allLogs);
        habit.setCurrentStreak(currentStreak);
        if (currentStreak > habit.getLongestStreak()) {
            habit.setLongestStreak(currentStreak);
        }

        Habit savedHabit = habitRepository.save(habit);
        activityLogService.record(habit.getUser(), "HABIT", habit.getId(), "LOGGED", "Logged progress for \"" + habit.getName() + "\"");
        return mapper.toHabitResponse(savedHabit, allLogs);
    }

    private int calculateStreak(Habit habit, List<HabitLog> logs) {
        Set<LocalDate> completedDates = logs.stream()
                .filter(l -> l.getCompletedCount() >= habit.getTargetCount())
                .map(HabitLog::getLogDate)
                .collect(Collectors.toSet());

        if (completedDates.isEmpty()) {
            return 0;
        }

        int streak = 0;
        LocalDate cursor = LocalDate.now();
        if (!completedDates.contains(cursor)) {
            cursor = cursor.minusDays(1);
        }

        while (completedDates.contains(cursor)) {
            streak += 1;
            cursor = cursor.minusDays(1);
        }
        return streak;
    }
}
