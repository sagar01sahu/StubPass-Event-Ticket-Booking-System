package com.stubpass.controller;

import com.stubpass.dto.AddSeatsRequest;
import com.stubpass.dto.CreateEventRequest;
import com.stubpass.dto.EventDto;
import com.stubpass.dto.UpdateEventRequest;
import com.stubpass.model.User;
import com.stubpass.model.UserRole;
import com.stubpass.service.EventService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/events")
public class EventController {

    private final EventService eventService;

    public EventController(EventService eventService) {
        this.eventService = eventService;
    }

    @GetMapping
    public Map<String, List<EventDto>> list(
        @RequestParam(name = "scope", defaultValue = "upcoming") String scope,
        @AuthenticationPrincipal User user
    ) {
        if ("all".equalsIgnoreCase(scope) && user != null && user.getRole() == UserRole.ADMIN) {
            return Map.of("events", eventService.listAll());
        }
        return Map.of("events", eventService.listUpcoming());
    }

    @GetMapping("/search")
    public Map<String, List<EventDto>> search(
        @RequestParam(required = false) String name,
        @RequestParam(required = false) String venue,
        @RequestParam(required = false) String category,
        @RequestParam(required = false) String fromDate,
        @RequestParam(required = false) String toDate,
        @RequestParam(required = false) BigDecimal minPrice,
        @RequestParam(required = false) BigDecimal maxPrice
    ) {
        return Map.of(
            "events",
            eventService.searchUpcoming(name, venue, category, fromDate, toDate, minPrice, maxPrice)
        );
    }

    @GetMapping("/{id}")
    public Map<String, EventDto> getById(@PathVariable Long id) {
        return Map.of("event", eventService.getById(id));
    }

    @PostMapping
    public ResponseEntity<Map<String, EventDto>> create(@Valid @RequestBody CreateEventRequest request) {
        EventDto created = eventService.createEvent(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("event", created));
    }

    @PutMapping("/{id}")
    public Map<String, EventDto> update(
        @PathVariable Long id,
        @Valid @RequestBody UpdateEventRequest request
    ) {
        return Map.of("event", eventService.updateEvent(id, request));
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> delete(@PathVariable Long id) {
        eventService.deleteEvent(id);
        return Map.of("deleted", true, "id", id);
    }

    @PostMapping("/{id}/add-seats")
    public Map<String, EventDto> addSeats(
        @PathVariable Long id,
        @Valid @RequestBody AddSeatsRequest request
    ) {
        return Map.of("event", eventService.addSeats(id, request.seats()));
    }
}
