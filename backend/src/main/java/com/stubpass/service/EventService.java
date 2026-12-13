package com.stubpass.service;

import com.stubpass.dto.CreateEventRequest;
import com.stubpass.dto.EventDto;
import com.stubpass.dto.UpdateEventRequest;
import com.stubpass.exception.AppException;
import com.stubpass.model.Event;
import com.stubpass.repository.BookingRepository;
import com.stubpass.repository.EventRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;

@Service
public class EventService {

    private final EventRepository eventRepository;
    private final BookingRepository bookingRepository;

    public EventService(EventRepository eventRepository, BookingRepository bookingRepository) {
        this.eventRepository = eventRepository;
        this.bookingRepository = bookingRepository;
    }

    @Transactional(readOnly = true)
    public List<EventDto> listUpcoming() {
        return eventRepository.findByEventDateAfterOrderByEventDateAscIdAsc(Instant.now())
            .stream()
            .map(EventDto::from)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<EventDto> listAll() {
        return eventRepository.findAllByOrderByEventDateAscIdAsc()
            .stream()
            .map(EventDto::from)
            .toList();
    }

    @Transactional(readOnly = true)
    public EventDto getById(Long id) {
        Event event = eventRepository.findById(id)
            .orElseThrow(() -> AppException.notFound("EVENT_NOT_FOUND", "Event not found"));
        return EventDto.from(event);
    }

    @Transactional(readOnly = true)
    public List<EventDto> searchUpcoming(
        String name,
        String venue,
        String category,
        String fromDate,
        String toDate,
        BigDecimal minPrice,
        BigDecimal maxPrice
    ) {
        if (minPrice != null && minPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw AppException.badRequest("minPrice must be a non-negative number");
        }
        if (maxPrice != null && maxPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw AppException.badRequest("maxPrice must be a non-negative number");
        }
        if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0) {
            throw AppException.badRequest("Minimum price cannot exceed maximum price");
        }

        Instant fromInstant = parseFilterDate(fromDate, false, "fromDate");
        Instant toInstant = parseFilterDate(toDate, true, "toDate");

        if (fromInstant != null && toInstant != null && fromInstant.isAfter(toInstant)) {
            throw AppException.badRequest("From date cannot be after To date");
        }

        Instant now = Instant.now();

        Specification<Event> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.greaterThan(root.get("eventDate"), now));

            if (name != null && !name.isBlank()) {
                predicates.add(cb.like(cb.lower(root.get("name")), "%" + name.trim().toLowerCase() + "%"));
            }
            if (venue != null && !venue.isBlank()) {
                predicates.add(cb.like(cb.lower(root.get("venue")), "%" + venue.trim().toLowerCase() + "%"));
            }
            if (category != null && !category.isBlank() && !"all".equalsIgnoreCase(category.trim())) {
                predicates.add(cb.equal(cb.lower(root.get("category")), category.trim().toLowerCase()));
            }
            if (fromInstant != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("eventDate"), fromInstant));
            }
            if (toInstant != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("eventDate"), toInstant));
            }
            if (minPrice != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("ticketPrice"), minPrice));
            }
            if (maxPrice != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("ticketPrice"), maxPrice));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Sort sort = Sort.by(Sort.Order.asc("eventDate"), Sort.Order.asc("id"));
        return eventRepository.findAll(spec, sort).stream().map(EventDto::from).toList();
    }

    @Transactional
    public EventDto createEvent(CreateEventRequest request) {
        String normalizedCode = request.eventCode().trim().toUpperCase();
        if (eventRepository.existsByEventCodeIgnoreCase(normalizedCode)) {
            throw AppException.conflict(
                "DUPLICATE_EVENT_CODE",
                "Event code " + normalizedCode + " already exists. Enter a different code."
            );
        }

        Instant eventDate = parseRequiredInstant(request.eventDate());

        Event event = new Event();
        event.setEventCode(normalizedCode);
        event.setName(request.name().trim());
        event.setVenue(request.venue().trim());
        event.setCategory(request.category().trim());
        event.setEventDate(eventDate);
        event.setTicketPrice(request.ticketPrice().setScale(2, RoundingMode.HALF_UP));
        event.setSeatsAvailable(request.seatsAvailable());

        return EventDto.from(eventRepository.save(event));
    }

    @Transactional
    public EventDto updateEvent(Long id, UpdateEventRequest request) {
        if (
            request.eventCode() == null &&
            request.name() == null &&
            request.venue() == null &&
            request.category() == null &&
            request.eventDate() == null &&
            request.ticketPrice() == null &&
            request.seatsAvailable() == null
        ) {
            throw AppException.badRequest("Provide at least one field to update");
        }

        Event event = eventRepository.findByIdForUpdate(id)
            .orElseThrow(() -> AppException.notFound("EVENT_NOT_FOUND", "Event not found"));

        if (request.eventCode() != null) {
            String normalizedCode = request.eventCode().trim().toUpperCase();
            eventRepository.findByEventCodeIgnoreCase(normalizedCode).ifPresent(existing -> {
                if (!existing.getId().equals(id)) {
                    throw AppException.conflict(
                        "DUPLICATE_EVENT_CODE",
                        "Event code " + normalizedCode + " already exists. Enter a different code."
                    );
                }
            });
            event.setEventCode(normalizedCode);
        }

        if (request.name() != null) {
            event.setName(request.name().trim());
        }
        if (request.venue() != null) {
            event.setVenue(request.venue().trim());
        }
        if (request.category() != null) {
            event.setCategory(request.category().trim());
        }
        if (request.eventDate() != null) {
            event.setEventDate(parseRequiredInstant(request.eventDate()));
        }
        if (request.ticketPrice() != null) {
            event.setTicketPrice(request.ticketPrice().setScale(2, RoundingMode.HALF_UP));
        }
        if (request.seatsAvailable() != null) {
            event.setSeatsAvailable(request.seatsAvailable());
        }

        return EventDto.from(eventRepository.save(event));
    }

    @Transactional
    public void deleteEvent(Long id) {
        Event event = eventRepository.findByIdForUpdate(id)
            .orElseThrow(() -> AppException.notFound("EVENT_NOT_FOUND", "Event not found"));

        if (bookingRepository.countByEventId(id) > 0) {
            throw AppException.conflict(
                "EVENT_HAS_BOOKINGS",
                "Cannot delete an event with existing bookings. Booking records must be preserved."
            );
        }

        eventRepository.delete(event);
    }

    @Transactional
    public EventDto addSeats(Long id, Integer seats) {
        if (seats == null || seats < 1) {
            throw AppException.badRequest("Seats must be a positive whole number");
        }

        Event event = eventRepository.findByIdForUpdate(id)
            .orElseThrow(() -> AppException.notFound("EVENT_NOT_FOUND", "Event not found"));

        event.setSeatsAvailable(event.getSeatsAvailable() + seats);
        return EventDto.from(eventRepository.save(event));
    }

    private Instant parseRequiredInstant(String raw) {
        try {
            return Instant.parse(raw.trim());
        } catch (DateTimeParseException ex) {
            throw AppException.badRequest("Enter a valid ISO-8601 date and time");
        }
    }

    private Instant parseFilterDate(String raw, boolean endOfDayIfDateOnly, String fieldName) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String trimmed = raw.trim();
        try {
            if (trimmed.matches("^\\d{4}-\\d{2}-\\d{2}$")) {
                LocalDate localDate = LocalDate.parse(trimmed);
                if (endOfDayIfDateOnly) {
                    return localDate.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant().minusMillis(1);
                }
                return localDate.atStartOfDay(ZoneOffset.UTC).toInstant();
            }
            return Instant.parse(trimmed);
        } catch (DateTimeParseException ex) {
            throw AppException.badRequest("Invalid " + fieldName);
        }
    }
}
