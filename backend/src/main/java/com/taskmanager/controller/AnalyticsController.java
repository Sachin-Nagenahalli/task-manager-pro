package com.taskmanager.controller;

import com.taskmanager.dto.analytics.AnalyticsResponse;
import com.taskmanager.security.AuthenticatedUser;
import com.taskmanager.service.AnalyticsService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/analytics")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/weekly")
    public ResponseEntity<AnalyticsResponse> getWeeklyAnalytics(@AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(analyticsService.getWeeklyAnalytics(user.getId()));
    }

    @GetMapping("/monthly")
    public ResponseEntity<AnalyticsResponse> getMonthlyAnalytics(@AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(analyticsService.getMonthlyAnalytics(user.getId()));
    }
}
