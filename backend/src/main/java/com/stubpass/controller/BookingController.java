package com.stubpass.controller;

import com.stubpass.dto.BookTicketsRequest;
import com.stubpass.dto.BookingDto;
import com.stubpass.model.User;
import com.stubpass.service.BookingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class BookingController {

    private final BookingService bookingService;

    public BookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @PostMapping("/events/{id}/book")
    public ResponseEntity<Map<String, Object>> book(
        @PathVariable Long id,
        @Valid @RequestBody BookTicketsRequest request,
        @AuthenticationPrincipal User user
    ) {
        BookingService.BookResult result = bookingService.bookTickets(user.getId(), id, request.tickets());
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
            "booking", result.booking(),
            "seatsAvailable", result.seatsAvailable()
        ));
    }

    @GetMapping("/bookings/me")
    public Map<String, List<BookingDto>> myBookings(@AuthenticationPrincipal User user) {
        return Map.of("bookings", bookingService.getMyBookings(user.getId()));
    }

    @PostMapping("/bookings/{id}/cancel")
    public Map<String, BookingDto> cancel(
        @PathVariable Long id,
        @AuthenticationPrincipal User user
    ) {
        return Map.of("booking", bookingService.cancelBooking(user.getId(), id));
    }
}
