package com.taskmanager.controller;

import com.taskmanager.dto.label.LabelRequest;
import com.taskmanager.dto.label.LabelResponse;
import com.taskmanager.security.AuthenticatedUser;
import com.taskmanager.service.LabelService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/labels")
public class LabelController {

    private final LabelService labelService;

    public LabelController(LabelService labelService) {
        this.labelService = labelService;
    }

    @GetMapping
    public ResponseEntity<List<LabelResponse>> getLabels(
            @AuthenticationPrincipal AuthenticatedUser currentUser
    ) {
        return ResponseEntity.ok(labelService.getLabels(currentUser.getId()));
    }

    @PostMapping
    public ResponseEntity<LabelResponse> createLabel(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody LabelRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(labelService.createLabel(currentUser.getId(), request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<LabelResponse> updateLabel(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long id,
            @Valid @RequestBody LabelRequest request
    ) {
        return ResponseEntity.ok(labelService.updateLabel(currentUser.getId(), id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteLabel(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long id
    ) {
        labelService.deleteLabel(currentUser.getId(), id);
        return ResponseEntity.noContent().build();
    }
}
