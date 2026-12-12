package com.taskmanager.dto.project;

import com.taskmanager.validation.ValidHexColor;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record ProjectRequest(
        @NotBlank(message = "Project name is required")
        @Size(min = 2, max = 140, message = "Project name must be between 2 and 140 characters")
        String name,

        @Size(max = 1000, message = "Description must be at most 1000 characters")
        String description,

        @ValidHexColor
        String color,

        LocalDate deadline,

        Boolean archived
) {}
