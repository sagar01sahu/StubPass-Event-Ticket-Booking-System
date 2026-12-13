package com.stubpass.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record CreateEventRequest(
    @NotBlank(message = "Event code is required")
    @Size(min = 2, max = 32, message = "Event code must be between 2 and 32 characters")
    @Pattern(regexp = "^[A-Za-z0-9_-]+$", message = "Event code may only contain letters, numbers, hyphens, and underscores")
    String eventCode,

    @NotBlank(message = "Event name is required")
    @Size(min = 2, max = 120, message = "Event name must be at least 2 characters")
    String name,

    @NotBlank(message = "Venue is required")
    @Size(min = 2, max = 120, message = "Venue must be at least 2 characters")
    String venue,

    @NotBlank(message = "Category is required")
    @Size(min = 2, max = 40, message = "Category is required")
    String category,

    @NotBlank(message = "Event date and time is required")
    String eventDate,

    @NotNull(message = "Ticket price is required")
    @DecimalMin(value = "0.00", message = "Ticket price cannot be negative")
    BigDecimal ticketPrice,

    @NotNull(message = "Seats available is required")
    @Min(value = 0, message = "Seats available cannot be negative")
    Integer seatsAvailable
) {}
