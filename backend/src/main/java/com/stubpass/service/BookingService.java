package com.stubpass.service;

import com.stubpass.dto.BookingDto;
import com.stubpass.exception.AppException;
import com.stubpass.model.Booking;
import com.stubpass.model.BookingStatus;
import com.stubpass.model.Event;
import com.stubpass.model.User;
import com.stubpass.repository.BookingRepository;
import com.stubpass.repository.EventRepository;
import com.stubpass.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;

@Service
public class BookingService {

    public record BookResult(BookingDto booking, int seatsAvailable) {}

    private final EventRepository eventRepository;
    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;

    public BookingService(
        EventRepository eventRepository,
        BookingRepository bookingRepository,
        UserRepository userRepository
    ) {
        this.eventRepository = eventRepository;
        this.bookingRepository = bookingRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public BookResult bookTickets(Long userId, Long eventId, Integer tickets) {
        if (tickets == null || tickets < 1) {
            throw AppException.badRequest("Tickets must be a whole number of at least 1");
        }

        // Acquire PostgreSQL SELECT ... FOR UPDATE row lock to guarantee atomic seat reservation
        Event event = eventRepository.findByIdForUpdate(eventId)
            .orElseThrow(() -> AppException.notFound("EVENT_NOT_FOUND", "Event not found"));

        Instant now = Instant.now();
        if (!event.getEventDate().isAfter(now)) {
            throw AppException.badRequest(
                "EVENT_ALREADY_STARTED",
                "This event has already started and can no longer be booked."
            );
        }

        if (event.getSeatsAvailable() < tickets) {
            String message = event.getSeatsAvailable() == 0
                ? "This event is sold out."
                : "Not enough seats available. Only " + event.getSeatsAvailable() + " seat"
                    + (event.getSeatsAvailable() == 1 ? "" : "s") + " left.";
            throw AppException.conflict("INSUFFICIENT_SEATS", message);
        }

        User user = userRepository.findById(userId)
            .orElseThrow(() -> AppException.unauthorized("UNAUTHORIZED", "User account no longer exists"));

        int updatedSeats = event.getSeatsAvailable() - tickets;
        event.setSeatsAvailable(updatedSeats);
        eventRepository.save(event);

        // Snapshot booking-time ticket price so later price changes never alter historical totals
        BigDecimal unitPrice = event.getTicketPrice().setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalPrice = unitPrice.multiply(BigDecimal.valueOf(tickets)).setScale(2, RoundingMode.HALF_UP);

        Booking booking = new Booking();
        booking.setUser(user);
        booking.setEvent(event);
        booking.setTickets(tickets);
        booking.setUnitPrice(unitPrice);
        booking.setTotalPrice(totalPrice);
        booking.setBookedAt(now);
        booking.setStatus(BookingStatus.CONFIRMED);

        Booking saved = bookingRepository.save(booking);
        return new BookResult(BookingDto.from(saved), updatedSeats);
    }

    @Transactional(readOnly = true)
    public List<BookingDto> getMyBookings(Long userId) {
        return bookingRepository.findByUserIdWithEvent(userId)
            .stream()
            .map(BookingDto::from)
            .toList();
    }

    @Transactional
    public BookingDto cancelBooking(Long userId, Long bookingId) {
        // Lock the booking row first to prevent concurrent double-cancellations
        Booking booking = bookingRepository.findByIdForUpdate(bookingId)
            .orElseThrow(() -> AppException.notFound("BOOKING_NOT_FOUND", "Booking not found"));

        // Strictly owner-only: even an admin cannot cancel another user's booking
        if (!booking.getUser().getId().equals(userId)) {
            throw AppException.forbidden(
                "BOOKING_FORBIDDEN",
                "Only the user who made this booking can cancel it."
            );
        }

        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw AppException.conflict("ALREADY_CANCELLED", "This booking has already been cancelled.");
        }

        // Lock the event row to safely return seats atomically
        Event event = eventRepository.findByIdForUpdate(booking.getEvent().getId())
            .orElseThrow(() -> AppException.notFound("EVENT_NOT_FOUND", "Associated event not found"));

        if (!event.getEventDate().isAfter(Instant.now())) {
            throw AppException.badRequest(
                "EVENT_ALREADY_STARTED",
                "Cannot cancel a booking after the event has started."
            );
        }

        booking.setStatus(BookingStatus.CANCELLED);
        event.setSeatsAvailable(event.getSeatsAvailable() + booking.getTickets());

        eventRepository.save(event);
        Booking saved = bookingRepository.save(booking);
        return BookingDto.from(saved);
    }
}
