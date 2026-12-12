package com.taskmanager.controller;

import com.taskmanager.dto.analytics.ProductivityPoint;
import com.taskmanager.dto.dashboard.DashboardSummaryResponse;
import com.taskmanager.security.AuthenticatedUser;
import com.taskmanager.service.DashboardService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/summary")
    public ResponseEntity<DashboardSummaryResponse> getSummary(@AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(dashboardService.getSummary(user.getId()));
    }

    @GetMapping("/productivity")
    public ResponseEntity<List<ProductivityPoint>> getProductivity(@AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(dashboardService.getProductivity(user.getId()));
    }
}
