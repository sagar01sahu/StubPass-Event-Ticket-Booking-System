package com.stubpass.dto;

import com.stubpass.model.Booking;
import com.stubpass.model.BookingStatus;
import com.stubpass.model.Event;

import java.math.BigDecimal;
import java.time.Instant;

public record BookingDto(
    Long id,
    Long userId,
    Long eventId,
    Integer tickets,
    BigDecimal unitPrice,
    BigDecimal totalPrice,
    Instant bookedAt,
    BookingStatus status,
    EventSummary event
) {
    public record EventSummary(
        Long id,
        String eventCode,
        String name,
        String venue,
        String category,
        Instant eventDate,
        BigDecimal ticketPrice
    ) {
        public static EventSummary from(Event e) {
            return new EventSummary(
                e.getId(),
                e.getEventCode(),
                e.getName(),
                e.getVenue(),
                e.getCategory(),
                e.getEventDate(),
                e.getTicketPrice()
            );
        }
    }

    public static BookingDto from(Booking booking) {
        return new BookingDto(
            booking.getId(),
            booking.getUser().getId(),
            booking.getEvent().getId(),
            booking.getTickets(),
            booking.getUnitPrice(),
            booking.getTotalPrice(),
            booking.getBookedAt(),
            booking.getStatus(),
            EventSummary.from(booking.getEvent())
        );
    }
}
