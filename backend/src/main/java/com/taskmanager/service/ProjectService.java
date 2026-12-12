package com.taskmanager.service;

import com.taskmanager.dto.project.ProjectRequest;
import com.taskmanager.dto.project.ProjectResponse;
import com.taskmanager.entity.Project;
import com.taskmanager.entity.Task;
import com.taskmanager.entity.TaskStatus;
import com.taskmanager.entity.User;
import com.taskmanager.exception.ResourceNotFoundException;
import com.taskmanager.mapper.EntityMapper;
import com.taskmanager.repository.ProjectRepository;
import com.taskmanager.repository.TaskRepository;
import com.taskmanager.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;
    private final UserRepository userRepository;
    private final ActivityLogService activityLogService;
    private final EntityMapper mapper;

    public ProjectService(
            ProjectRepository projectRepository,
            TaskRepository taskRepository,
            UserRepository userRepository,
            ActivityLogService activityLogService,
            EntityMapper mapper
    ) {
        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
        this.activityLogService = activityLogService;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public List<ProjectResponse> getProjects(Long userId) {
        return projectRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(this::mapWithProgress)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProjectResponse getProjectById(Long userId, Long projectId) {
        Project project = projectRepository.findByIdAndUserId(projectId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found."));
        return mapWithProgress(project);
    }

    @Transactional
    public ProjectResponse createProject(Long userId, ProjectRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        Project project = new Project();
        project.setUser(user);
        project.setName(request.name().trim());
        project.setDescription(request.description() != null ? request.description().trim() : null);
        project.setColor(request.color() != null && !request.color().isBlank() ? request.color().trim() : "#6366f1");
        project.setDeadline(request.deadline());
        project.setArchived(Boolean.TRUE.equals(request.archived()));

        Project saved = projectRepository.save(project);
        activityLogService.record(user, "PROJECT", saved.getId(), "CREATED", "Created project \"" + saved.getName() + "\"");
        return mapWithProgress(saved);
    }

    @Transactional
    public ProjectResponse updateProject(Long userId, Long projectId, ProjectRequest request) {
        Project project = projectRepository.findByIdAndUserId(projectId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found."));

        project.setName(request.name().trim());
        project.setDescription(request.description() != null ? request.description().trim() : null);
        if (request.color() != null && !request.color().isBlank()) {
            project.setColor(request.color().trim());
        }
        project.setDeadline(request.deadline());
        if (request.archived() != null) {
            project.setArchived(request.archived());
        }

        Project saved = projectRepository.save(project);
        activityLogService.record(project.getUser(), "PROJECT", saved.getId(), "UPDATED", "Updated project \"" + saved.getName() + "\"");
        return mapWithProgress(saved);
    }

    @Transactional
    public void deleteProject(Long userId, Long projectId) {
        Project project = projectRepository.findByIdAndUserId(projectId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found."));

        List<Task> tasks = taskRepository.findByUserIdAndProjectIdOrderByPositionAscCreatedAtDesc(userId, projectId);
        if (!tasks.isEmpty()) {
            tasks.forEach(task -> task.setProject(null));
            taskRepository.saveAll(tasks);
        }

        String projectName = project.getName();
        User owner = project.getUser();
        projectRepository.delete(project);
        activityLogService.record(owner, "PROJECT", projectId, "DELETED", "Deleted project \"" + projectName + "\"");
    }

    private ProjectResponse mapWithProgress(Project project) {
        long total = taskRepository.countByProjectId(project.getId());
        long completed = taskRepository.countByProjectIdAndStatus(project.getId(), TaskStatus.COMPLETED);
        return mapper.toProjectResponse(project, total, completed);
    }
}
