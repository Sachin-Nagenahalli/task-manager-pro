package com.taskmanager.service;

import com.taskmanager.entity.ActivityLog;
import com.taskmanager.entity.User;
import com.taskmanager.repository.ActivityLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ActivityLogService {

    private final ActivityLogRepository activityLogRepository;

    public ActivityLogService(ActivityLogRepository activityLogRepository) {
        this.activityLogRepository = activityLogRepository;
    }

    @Transactional
    public void record(User user, String entityType, Long entityId, String action, String description) {
        ActivityLog log = new ActivityLog();
        log.setUser(user);
        log.setEntityType(entityType);
        log.setEntityId(entityId);
        log.setAction(action);
        log.setDescription(description);
        activityLogRepository.save(log);
    }
}
