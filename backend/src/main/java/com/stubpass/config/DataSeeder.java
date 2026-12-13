package com.stubpass.config;

import com.stubpass.model.Event;
import com.stubpass.model.User;
import com.stubpass.model.UserRole;
import com.stubpass.repository.EventRepository;
import com.stubpass.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Component
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final EventRepository eventRepository;
    private final PasswordEncoder passwordEncoder;
    private final boolean seedEvents;
    private final String adminName;
    private final String adminEmail;
    private final String adminPassword;

    public DataSeeder(
        UserRepository userRepository,
        EventRepository eventRepository,
        PasswordEncoder passwordEncoder,
        @Value("${app.seed.events:true}") boolean seedEvents,
        @Value("${app.admin.name:Admin}") String adminName,
        @Value("${app.admin.email:}") String adminEmail,
        @Value("${app.admin.password:}") String adminPassword
    ) {
        this.userRepository = userRepository;
        this.eventRepository = eventRepository;
        this.passwordEncoder = passwordEncoder;
        this.seedEvents = seedEvents;
        this.adminName = adminName;
        this.adminEmail = adminEmail != null ? adminEmail.trim().toLowerCase() : "";
        this.adminPassword = adminPassword != null ? adminPassword.trim() : "";
    }

    @Override
    public void run(String... args) {
        if (!adminEmail.isEmpty() && !adminPassword.isEmpty() && !userRepository.existsByEmailIgnoreCase(adminEmail)) {
            User admin = new User();
            admin.setName(adminName != null && !adminName.isBlank() ? adminName.trim() : "Admin");
            admin.setEmail(adminEmail);
            admin.setPasswordHash(passwordEncoder.encode(adminPassword));
            admin.setRole(UserRole.ADMIN);
            userRepository.save(admin);
        }

        if (seedEvents && eventRepository.count() == 0) {
            Instant base = Instant.now().truncatedTo(ChronoUnit.DAYS);
            List<Event> sampleEvents = List.of(
                buildEvent("CON-101", "Monsoon Strings Live", "City Amphitheatre", "Concert",
                    base.plus(38, ChronoUnit.DAYS).plus(13, ChronoUnit.HOURS).plus(30, ChronoUnit.MINUTES),
                    new BigDecimal("1200.00"), 84),
                buildEvent("CNF-204", "DevCraft Summit", "Convention Centre", "Conference",
                    base.plus(44, ChronoUnit.DAYS).plus(13, ChronoUnit.HOURS).plus(30, ChronoUnit.MINUTES),
                    new BigDecimal("2500.00"), 212),
                buildEvent("THE-310", "The Last Lantern", "Rang Manch Hall", "Theatre",
                    base.plus(53, ChronoUnit.DAYS).plus(13, ChronoUnit.HOURS).plus(30, ChronoUnit.MINUTES),
                    new BigDecimal("600.00"), 0),
                buildEvent("SPT-415", "City Derby Final", "Central Stadium", "Sports",
                    base.plus(60, ChronoUnit.DAYS).plus(13, ChronoUnit.HOURS).plus(30, ChronoUnit.MINUTES),
                    new BigDecimal("450.00"), 1430),
                buildEvent("CON-205", "Jazz on the Lawn", "Botanical Gardens Pavilion", "Concert",
                    base.plus(74, ChronoUnit.DAYS).plus(14, ChronoUnit.HOURS),
                    new BigDecimal("900.00"), 120),
                buildEvent("CNF-308", "Design Systems India", "Tech Hub Auditorium", "Conference",
                    base.plus(82, ChronoUnit.DAYS).plus(4, ChronoUnit.HOURS).plus(30, ChronoUnit.MINUTES),
                    new BigDecimal("1800.00"), 65)
            );
            eventRepository.saveAll(sampleEvents);
        }
    }

    private Event buildEvent(
        String code,
        String name,
        String venue,
        String category,
        Instant eventDate,
        BigDecimal price,
        int seats
    ) {
        Event e = new Event();
        e.setEventCode(code);
        e.setName(name);
        e.setVenue(venue);
        e.setCategory(category);
        e.setEventDate(eventDate);
        e.setTicketPrice(price);
        e.setSeatsAvailable(seats);
        return e;
    }
}
