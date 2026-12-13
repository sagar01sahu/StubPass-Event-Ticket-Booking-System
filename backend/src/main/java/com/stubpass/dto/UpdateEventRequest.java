package com.stubpass.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record UpdateEventRequest(
    @Size(min = 2, max = 32, message = "Event code must be between 2 and 32 characters")
    @Pattern(regexp = "^[A-Za-z0-9_-]+$", message = "Event code may only contain letters, numbers, hyphens, and underscores")
    String eventCode,

    @Size(min = 2, max = 120, message = "Event name must be at least 2 characters")
    String name,

    @Size(min = 2, max = 120, message = "Venue must be at least 2 characters")
    String venue,

    @Size(min = 2, max = 40, message = "Category is required")
    String category,

    String eventDate,

    @DecimalMin(value = "0.00", message = "Ticket price cannot be negative")
    BigDecimal ticketPrice,

    @Min(value = 0, message = "Seats available cannot be negative")
    Integer seatsAvailable
) {}
