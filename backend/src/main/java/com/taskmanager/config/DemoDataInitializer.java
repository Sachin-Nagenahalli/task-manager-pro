package com.taskmanager.config;

import com.taskmanager.entity.Habit;
import com.taskmanager.entity.HabitFrequency;
import com.taskmanager.entity.HabitLog;
import com.taskmanager.entity.Label;
import com.taskmanager.entity.Project;
import com.taskmanager.entity.Subtask;
import com.taskmanager.entity.Task;
import com.taskmanager.entity.TaskLabel;
import com.taskmanager.entity.TaskPriority;
import com.taskmanager.entity.TaskStatus;
import com.taskmanager.entity.User;
import com.taskmanager.entity.UserPreference;
import com.taskmanager.repository.HabitLogRepository;
import com.taskmanager.repository.HabitRepository;
import com.taskmanager.repository.LabelRepository;
import com.taskmanager.repository.ProjectRepository;
import com.taskmanager.repository.TaskRepository;
import com.taskmanager.repository.UserPreferenceRepository;
import com.taskmanager.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

@Component
@Profile("!test")
public class DemoDataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final ProjectRepository projectRepository;
    private final LabelRepository labelRepository;
    private final TaskRepository taskRepository;
    private final HabitRepository habitRepository;
    private final HabitLogRepository habitLogRepository;
    private final PasswordEncoder passwordEncoder;

    public DemoDataInitializer(
            UserRepository userRepository,
            UserPreferenceRepository preferenceRepository,
            ProjectRepository projectRepository,
            LabelRepository labelRepository,
            TaskRepository taskRepository,
            HabitRepository habitRepository,
            HabitLogRepository habitLogRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.preferenceRepository = preferenceRepository;
        this.projectRepository = projectRepository;
        this.labelRepository = labelRepository;
        this.taskRepository = taskRepository;
        this.habitRepository = habitRepository;
        this.habitLogRepository = habitLogRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.existsByEmailIgnoreCase("demo@taskflow.app")) {
            return;
        }

        User demo = new User();
        demo.setName("Alex Morgan");
        demo.setEmail("demo@taskflow.app");
        demo.setPasswordHash(passwordEncoder.encode("Password1!"));
        demo.setRole("Product Lead");
        demo.setBio("Leading Q4 roadmap execution, engineering sprints, and daily deep-work habits.");
        User savedUser = userRepository.save(demo);

        UserPreference preference = new UserPreference();
        preference.setUser(savedUser);
        preferenceRepository.save(preference);

        Project launch = createProject(savedUser, "Product Launch Q4", "Core roadmap and GTM deliverables", "#6366f1", LocalDate.now().plusDays(14));
        Project platform = createProject(savedUser, "Platform Reliability", "API hardening, observability, and CI/CD", "#8b5cf6", LocalDate.now().plusDays(30));

        Label deepWork = createLabel(savedUser, "Deep Work", "#6366f1");
        Label sprint = createLabel(savedUser, "Sprint", "#10b981");
        Label review = createLabel(savedUser, "Review", "#f59e0b");

        LocalDate today = LocalDate.now();
        createTask(savedUser, launch, "Finalize launch checklist", "Verify pricing page copy and onboarding flows", TaskStatus.IN_PROGRESS, TaskPriority.HIGH, today, LocalTime.of(15, 0), deepWork);
        createTask(savedUser, launch, "Approve customer case study", "Review quotes with marketing lead", TaskStatus.REVIEW, TaskPriority.MEDIUM, today.plusDays(2), LocalTime.of(11, 30), review);
        createTask(savedUser, platform, "Audit JWT refresh token rotation", "Verify expiry edge cases and CORS headers", TaskStatus.TODO, TaskPriority.URGENT, today.minusDays(1), LocalTime.of(10, 0), sprint);
        createTask(savedUser, platform, "Set up Flyway production checks", "Confirm schema indexes on tasks table", TaskStatus.COMPLETED, TaskPriority.HIGH, today.minusDays(2), null, sprint);
        createTask(savedUser, null, "Schedule 1:1 design feedback session", "Inbox capture without project assignment yet", TaskStatus.BACKLOG, TaskPriority.LOW, today.plusDays(4), null, review);

        Habit deepWorkHabit = new Habit();
        deepWorkHabit.setUser(savedUser);
        deepWorkHabit.setName("90-min Deep Work Block");
        deepWorkHabit.setDescription("Uninterrupted focus session before noon");
        deepWorkHabit.setFrequency(HabitFrequency.DAILY);
        deepWorkHabit.setTargetCount(1);
        deepWorkHabit.setColor("#6366f1");
        deepWorkHabit.setCurrentStreak(3);
        deepWorkHabit.setLongestStreak(7);
        Habit savedHabit = habitRepository.save(deepWorkHabit);

        for (int i = 0; i < 3; i++) {
            HabitLog log = new HabitLog();
            log.setHabit(savedHabit);
            log.setLogDate(today.minusDays(i));
            log.setCompletedCount(1);
            habitLogRepository.save(log);
        }
    }

    private Project createProject(User user, String name, String desc, String color, LocalDate deadline) {
        Project project = new Project();
        project.setUser(user);
        project.setName(name);
        project.setDescription(desc);
        project.setColor(color);
        project.setDeadline(deadline);
        return projectRepository.save(project);
    }

    private Label createLabel(User user, String name, String color) {
        Label label = new Label();
        label.setUser(user);
        label.setName(name);
        label.setColor(color);
        return labelRepository.save(label);
    }

    private void createTask(
            User user,
            Project project,
            String title,
            String description,
            TaskStatus status,
            TaskPriority priority,
            LocalDate dueDate,
            LocalTime dueTime,
            Label label
    ) {
        Task task = new Task();
        task.setUser(user);
        task.setProject(project);
        task.setTitle(title);
        task.setDescription(description);
        task.setStatus(status);
        task.setPriority(priority);
        task.setDueDate(dueDate);
        task.setDueTime(dueTime);
        if (status == TaskStatus.COMPLETED) {
            task.setCompletedAt(Instant.now());
        }
        task.getTaskLabels().add(new TaskLabel(task, label));

        Subtask sub = new Subtask();
        sub.setTask(task);
        sub.setTitle("Verify acceptance criteria");
        sub.setCompleted(status == TaskStatus.COMPLETED);
        sub.setPosition(0);
        task.getSubtasks().add(sub);

        taskRepository.save(task);
    }
}
