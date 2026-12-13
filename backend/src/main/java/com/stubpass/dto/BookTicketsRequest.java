package com.stubpass.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record BookTicketsRequest(
    @NotNull(message = "Tickets must be a whole number of at least 1")
    @Min(value = 1, message = "Tickets must be at least 1")
    Integer tickets
) {}
