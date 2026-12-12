package com.taskmanager.dto.label;

import com.taskmanager.validation.ValidHexColor;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LabelRequest(
        @NotBlank(message = "Label name is required")
        @Size(min = 1, max = 80, message = "Label name must be between 1 and 80 characters")
        String name,

        @ValidHexColor
        String color
) {}
