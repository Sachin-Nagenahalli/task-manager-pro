package com.taskmanager.controller;

import com.taskmanager.dto.habit.HabitLogRequest;
import com.taskmanager.dto.habit.HabitLogResponse;
import com.taskmanager.dto.habit.HabitRequest;
import com.taskmanager.dto.habit.HabitResponse;
import com.taskmanager.security.AuthenticatedUser;
import com.taskmanager.service.HabitService;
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
@RequestMapping("/api/v1/habits")
public class HabitController {

    private final HabitService habitService;

    public HabitController(HabitService habitService) {
        this.habitService = habitService;
    }

    @GetMapping
    public ResponseEntity<List<HabitResponse>> getHabits(@AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(habitService.getHabits(user.getId()));
    }

    @PostMapping
    public ResponseEntity<HabitResponse> createHabit(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody HabitRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(habitService.createHabit(user.getId(), request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<HabitResponse> updateHabit(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long id,
            @Valid @RequestBody HabitRequest request
    ) {
        return ResponseEntity.ok(habitService.updateHabit(user.getId(), id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteHabit(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long id
    ) {
        habitService.deleteHabit(user.getId(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/logs")
    public ResponseEntity<HabitResponse> logHabit(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long id,
            @Valid @RequestBody(required = false) HabitLogRequest request
    ) {
        return ResponseEntity.ok(habitService.logHabit(user.getId(), id, request));
    }

    @GetMapping("/{id}/logs")
    public ResponseEntity<List<HabitLogResponse>> getHabitLogs(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long id
    ) {
        return ResponseEntity.ok(habitService.getHabitLogs(user.getId(), id));
    }
}
