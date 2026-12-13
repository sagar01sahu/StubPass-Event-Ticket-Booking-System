package com.stubpass.dto;

import com.stubpass.model.Event;

import java.math.BigDecimal;
import java.time.Instant;

public record EventDto(
    Long id,
    String eventCode,
    String name,
    String venue,
    String category,
    Instant eventDate,
    BigDecimal ticketPrice,
    Integer seatsAvailable,
    Instant createdAt,
    Instant updatedAt
) {
    public static EventDto from(Event event) {
        return new EventDto(
            event.getId(),
            event.getEventCode(),
            event.getName(),
            event.getVenue(),
            event.getCategory(),
            event.getEventDate(),
            event.getTicketPrice(),
            event.getSeatsAvailable(),
            event.getCreatedAt(),
            event.getUpdatedAt()
        );
    }
}
