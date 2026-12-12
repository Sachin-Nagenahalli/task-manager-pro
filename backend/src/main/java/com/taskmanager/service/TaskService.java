package com.taskmanager.service;

import com.taskmanager.dto.common.PageResponse;
import com.taskmanager.dto.task.BulkTaskUpdateRequest;
import com.taskmanager.dto.task.SubtaskDto;
import com.taskmanager.dto.task.TaskRequest;
import com.taskmanager.dto.task.TaskResponse;
import com.taskmanager.entity.Label;
import com.taskmanager.entity.Project;
import com.taskmanager.entity.Subtask;
import com.taskmanager.entity.Task;
import com.taskmanager.entity.TaskLabel;
import com.taskmanager.entity.TaskPriority;
import com.taskmanager.entity.TaskStatus;
import com.taskmanager.entity.User;
import com.taskmanager.exception.BadRequestException;
import com.taskmanager.exception.ResourceNotFoundException;
import com.taskmanager.mapper.EntityMapper;
import com.taskmanager.repository.LabelRepository;
import com.taskmanager.repository.ProjectRepository;
import com.taskmanager.repository.TaskRepository;
import com.taskmanager.repository.UserRepository;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class TaskService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("createdAt", "dueDate", "priority", "position", "updatedAt");

    private final TaskRepository taskRepository;
    private final UserRepository userRepository;
    private final ProjectRepository projectRepository;
    private final LabelRepository labelRepository;
    private final ActivityLogService activityLogService;
    private final EntityMapper mapper;

    public TaskService(
            TaskRepository taskRepository,
            UserRepository userRepository,
            ProjectRepository projectRepository,
            LabelRepository labelRepository,
            ActivityLogService activityLogService,
            EntityMapper mapper
    ) {
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
        this.projectRepository = projectRepository;
        this.labelRepository = labelRepository;
        this.activityLogService = activityLogService;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public PageResponse<TaskResponse> getTasks(
            Long userId,
            String search,
            TaskStatus status,
            TaskPriority priority,
            Long projectId,
            Long labelId,
            String dueFilter,
            LocalDate startDate,
            LocalDate endDate,
            String sortBy,
            String sortDir,
            int page,
            int size
    ) {
        String safeSort = sortBy != null && ALLOWED_SORT_FIELDS.contains(sortBy) ? sortBy : "createdAt";
        Sort.Direction direction = "asc".equalsIgnoreCase(sortDir) ? Sort.Direction.ASC : Sort.Direction.DESC;
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 200), Sort.by(direction, safeSort));

        String normalizedDueFilter = (dueFilter == null || dueFilter.isBlank())
                ? "all"
                : dueFilter.trim().toLowerCase(Locale.ROOT);
        if (!Set.of("all", "inbox", "today", "upcoming", "overdue").contains(normalizedDueFilter)) {
            throw new BadRequestException("Invalid dueFilter: " + dueFilter);
        }

        Specification<Task> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("user").get("id"), userId));

            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("description"), "")), pattern)
                ));
            }

            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }

            if (priority != null) {
                predicates.add(cb.equal(root.get("priority"), priority));
            }

            if (projectId != null) {
                predicates.add(cb.equal(root.get("project").get("id"), projectId));
            }

            if (labelId != null) {
                if (query != null) {
                    query.distinct(true);
                }
                Join<Task, TaskLabel> tlJoin = root.join("taskLabels");
                predicates.add(cb.equal(tlJoin.get("label").get("id"), labelId));
            }

            LocalDate today = LocalDate.now();
            switch (normalizedDueFilter) {
                case "inbox" -> {
                    predicates.add(cb.isNull(root.get("project")));
                    predicates.add(cb.notEqual(root.get("status"), TaskStatus.COMPLETED));
                }
                case "today" -> predicates.add(cb.equal(root.get("dueDate"), today));
                case "upcoming" -> {
                    predicates.add(cb.notEqual(root.get("status"), TaskStatus.COMPLETED));
                    predicates.add(cb.isNotNull(root.get("dueDate")));
                    predicates.add(cb.greaterThanOrEqualTo(root.get("dueDate"), today));
                }
                case "overdue" -> {
                    predicates.add(cb.notEqual(root.get("status"), TaskStatus.COMPLETED));
                    predicates.add(cb.isNotNull(root.get("dueDate")));
                    predicates.add(cb.lessThan(root.get("dueDate"), today));
                }
                default -> {
                    // "all": no additional dueFilter predicate
                }
            }

            if (startDate != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("dueDate"), startDate));
            }

            if (endDate != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("dueDate"), endDate));
            }

            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<Task> result = taskRepository.findAll(spec, pageable);
        List<TaskResponse> content = result.getContent().stream().map(mapper::toTaskResponse).toList();

        return new PageResponse<>(
                content,
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages(),
                result.isLast()
        );
    }

    @Transactional(readOnly = true)
    public TaskResponse getTaskById(Long userId, Long taskId) {
        Task task = taskRepository.findByIdAndUserId(taskId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found."));
        return mapper.toTaskResponse(task);
    }

    @Transactional
    public TaskResponse createTask(Long userId, TaskRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        Task task = new Task();
        task.setUser(user);
        applyTaskFields(task, userId, request);

        Task saved = taskRepository.save(task);
        activityLogService.record(user, "TASK", saved.getId(), "CREATED", "Created task \"" + saved.getTitle() + "\"");
        return mapper.toTaskResponse(saved);
    }

    @Transactional
    public TaskResponse updateTask(Long userId, Long taskId, TaskRequest request) {
        Task task = taskRepository.findByIdAndUserId(taskId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found."));

        applyTaskFields(task, userId, request);
        Task saved = taskRepository.save(task);
        activityLogService.record(task.getUser(), "TASK", saved.getId(), "UPDATED", "Updated task \"" + saved.getTitle() + "\"");
        return mapper.toTaskResponse(saved);
    }

    @Transactional
    public TaskResponse toggleComplete(Long userId, Long taskId) {
        Task task = taskRepository.findByIdAndUserId(taskId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found."));

        if (task.getStatus() == TaskStatus.COMPLETED) {
            task.setStatus(TaskStatus.TODO);
            task.setCompletedAt(null);
            activityLogService.record(task.getUser(), "TASK", task.getId(), "REOPENED", "Reopened task \"" + task.getTitle() + "\"");
        } else {
            task.setStatus(TaskStatus.COMPLETED);
            task.setCompletedAt(Instant.now());
            activityLogService.record(task.getUser(), "TASK", task.getId(), "COMPLETED", "Completed task \"" + task.getTitle() + "\"");
        }

        return mapper.toTaskResponse(taskRepository.save(task));
    }

    @Transactional
    public TaskResponse updateTaskStatus(Long userId, Long taskId, TaskStatus status, Integer position) {
        if (status == null) {
            throw new BadRequestException("Task status is required.");
        }
        Task task = taskRepository.findByIdAndUserId(taskId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found."));

        TaskStatus previousStatus = task.getStatus();
        updateStatus(task, status);
        if (position != null) {
            task.setPosition(position);
        }

        Task saved = taskRepository.save(task);
        String action = status == TaskStatus.COMPLETED
                ? "COMPLETED"
                : (previousStatus == TaskStatus.COMPLETED ? "REOPENED" : "STATUS_UPDATED");
        activityLogService.record(
                task.getUser(),
                "TASK",
                saved.getId(),
                action,
                "Updated status of task \"" + saved.getTitle() + "\" to " + status.name()
        );
        return mapper.toTaskResponse(saved);
    }

    @Transactional
    public List<TaskResponse> bulkUpdate(Long userId, BulkTaskUpdateRequest request) {
        Project targetProject = null;
        if (request.projectId() != null) {
            targetProject = projectRepository.findByIdAndUserId(request.projectId(), userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Project not found."));
        }

        List<Task> updated = new ArrayList<>();
        for (Long taskId : request.taskIds()) {
            Task task = taskRepository.findByIdAndUserId(taskId, userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Task " + taskId + " not found."));

            if (request.status() != null) {
                updateStatus(task, request.status());
            }
            if (request.priority() != null) {
                task.setPriority(request.priority());
            }
            if (Boolean.TRUE.equals(request.clearProject())) {
                task.setProject(null);
            } else if (targetProject != null) {
                task.setProject(targetProject);
            }
            updated.add(taskRepository.save(task));
        }
        return updated.stream().map(mapper::toTaskResponse).toList();
    }

    @Transactional
    public void deleteTask(Long userId, Long taskId) {
        Task task = taskRepository.findByIdAndUserId(taskId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found."));
        String title = task.getTitle();
        User owner = task.getUser();
        taskRepository.delete(task);
        activityLogService.record(owner, "TASK", taskId, "DELETED", "Deleted task \"" + title + "\"");
    }

    private void applyTaskFields(Task task, Long userId, TaskRequest request) {
        task.setTitle(request.title().trim());
        task.setDescription(request.description() != null ? request.description().trim() : null);
        updateStatus(task, request.status() != null ? request.status() : (task.getStatus() != null ? task.getStatus() : TaskStatus.TODO));
        task.setPriority(request.priority() != null ? request.priority() : (task.getPriority() != null ? task.getPriority() : TaskPriority.MEDIUM));
        task.setDueDate(request.dueDate());
        task.setDueTime(request.dueTime());
        if (request.position() != null) {
            task.setPosition(request.position());
        }

        if (request.projectId() != null) {
            Project project = projectRepository.findByIdAndUserId(request.projectId(), userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Project not found."));
            task.setProject(project);
        } else {
            task.setProject(null);
        }

        if (request.labelIds() != null) {
            Set<Long> targetLabelIds = new LinkedHashSet<>(request.labelIds());
            task.getTaskLabels().removeIf(tl -> !targetLabelIds.contains(tl.getLabel().getId()));
            Set<Long> existingLabelIds = task.getTaskLabels().stream()
                    .map(tl -> tl.getLabel().getId())
                    .collect(Collectors.toSet());
            for (Long labelId : targetLabelIds) {
                if (!existingLabelIds.contains(labelId)) {
                    Label label = labelRepository.findByIdAndUserId(labelId, userId)
                            .orElseThrow(() -> new ResourceNotFoundException("Label " + labelId + " not found."));
                    task.getTaskLabels().add(new TaskLabel(task, label));
                }
            }
        }

        if (request.subtasks() != null) {
            task.getSubtasks().clear();
            int index = 0;
            for (SubtaskDto subDto : request.subtasks()) {
                if (subDto.title() == null || subDto.title().isBlank()) {
                    continue;
                }
                Subtask subtask = new Subtask();
                subtask.setTask(task);
                subtask.setTitle(subDto.title().trim());
                subtask.setCompleted(Boolean.TRUE.equals(subDto.completed()));
                subtask.setPosition(subDto.position() != null ? subDto.position() : index);
                task.getSubtasks().add(subtask);
                index += 1;
            }
        }
    }

    private void updateStatus(Task task, TaskStatus nextStatus) {
        task.setStatus(nextStatus);
        if (nextStatus == TaskStatus.COMPLETED) {
            if (task.getCompletedAt() == null) {
                task.setCompletedAt(Instant.now());
            }
        } else {
            task.setCompletedAt(null);
        }
    }
}
