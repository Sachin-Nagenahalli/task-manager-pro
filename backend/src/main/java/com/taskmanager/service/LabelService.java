package com.taskmanager.service;

import com.taskmanager.dto.label.LabelRequest;
import com.taskmanager.dto.label.LabelResponse;
import com.taskmanager.entity.Label;
import com.taskmanager.entity.User;
import com.taskmanager.exception.ConflictException;
import com.taskmanager.exception.ResourceNotFoundException;
import com.taskmanager.mapper.EntityMapper;
import com.taskmanager.repository.LabelRepository;
import com.taskmanager.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class LabelService {

    private final LabelRepository labelRepository;
    private final UserRepository userRepository;
    private final EntityMapper mapper;

    public LabelService(LabelRepository labelRepository, UserRepository userRepository, EntityMapper mapper) {
        this.labelRepository = labelRepository;
        this.userRepository = userRepository;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public List<LabelResponse> getLabels(Long userId) {
        return labelRepository.findByUserIdOrderByNameAsc(userId)
                .stream()
                .map(mapper::toLabelResponse)
                .toList();
    }

    @Transactional
    public LabelResponse createLabel(Long userId, LabelRequest request) {
        String name = request.name().trim();
        if (labelRepository.existsByUserIdAndNameIgnoreCase(userId, name)) {
            throw new ConflictException("A label with this name already exists.");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        Label label = new Label();
        label.setUser(user);
        label.setName(name);
        label.setColor(request.color() != null && !request.color().isBlank() ? request.color().trim() : "#8b5cf6");

        return mapper.toLabelResponse(labelRepository.save(label));
    }

    @Transactional
    public LabelResponse updateLabel(Long userId, Long labelId, LabelRequest request) {
        Label label = labelRepository.findByIdAndUserId(labelId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Label not found."));

        String newName = request.name().trim();
        if (!label.getName().equalsIgnoreCase(newName) && labelRepository.existsByUserIdAndNameIgnoreCase(userId, newName)) {
            throw new ConflictException("A label with this name already exists.");
        }

        label.setName(newName);
        if (request.color() != null && !request.color().isBlank()) {
            label.setColor(request.color().trim());
        }

        return mapper.toLabelResponse(labelRepository.save(label));
    }

    @Transactional
    public void deleteLabel(Long userId, Long labelId) {
        Label label = labelRepository.findByIdAndUserId(labelId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Label not found."));
        labelRepository.delete(label);
    }
}
