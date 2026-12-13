package com.stubpass.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record AddSeatsRequest(
    @NotNull(message = "Seats must be a positive whole number")
    @Min(value = 1, message = "Seats to add must be at least 1")
    Integer seats
) {}
