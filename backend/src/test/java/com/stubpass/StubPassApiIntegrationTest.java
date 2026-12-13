package com.stubpass;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.stubpass.model.Event;
import com.stubpass.model.User;
import com.stubpass.model.UserRole;
import com.stubpass.repository.BookingRepository;
import com.stubpass.repository.EventRepository;
import com.stubpass.repository.UserRepository;
import com.stubpass.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class StubPassApiIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private EventRepository eventRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    private String adminToken;
    private String userToken;
    private String otherUserToken;

    @BeforeEach
    void setUp() {
        bookingRepository.deleteAll();
        eventRepository.deleteAll();
        userRepository.deleteAll();

        User admin = createUser("Admin User", "admin@test.local", UserRole.ADMIN);
        User asha = createUser("Asha Verma", "asha@test.local", UserRole.USER);
        User rohan = createUser("Rohan Mehta", "rohan@test.local", UserRole.USER);

        adminToken = jwtService.generateToken(admin);
        userToken = jwtService.generateToken(asha);
        otherUserToken = jwtService.generateToken(rohan);
    }

    private User createUser(String name, String email, UserRole role) {
        User u = new User();
        u.setName(name);
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode("Password123!"));
        u.setRole(role);
        return userRepository.save(u);
    }

    private Event createEvent(String code, String name, String venue, String category, Instant date, BigDecimal price, int seats) {
        Event e = new Event();
        e.setEventCode(code);
        e.setName(name);
        e.setVenue(venue);
        e.setCategory(category);
        e.setEventDate(date);
        e.setTicketPrice(price);
        e.setSeatsAvailable(seats);
        return eventRepository.save(e);
    }

    @Test
    void registerAlwaysCreatesNormalUserAndProtectsAllPrivateRoutes() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"name":"New User","email":"new@test.local","password":"Password123!","role":"admin"}
                """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.user.role").value("user"))
            .andExpect(jsonPath("$.token").isNotEmpty());

        mockMvc.perform(get("/api/events")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/bookings/me")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/events/1/book")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"tickets\":1}"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void enforcesUniqueEventCodeAndAdminAuthorization() throws Exception {
        String payload = objectMapper.writeValueAsString(Map.of(
            "eventCode", "CON-101",
            "name", "Monsoon Strings Live",
            "venue", "City Amphitheatre",
            "category", "Concert",
            "eventDate", Instant.now().plus(48, ChronoUnit.HOURS).toString(),
            "ticketPrice", 1200,
            "seatsAvailable", 84
        ));

        // Normal user receives 403
        mockMvc.perform(post("/api/events")
                .header("Authorization", "Bearer " + userToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isForbidden());

        // Admin creates event
        mockMvc.perform(post("/api/events")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.event.eventCode").value("CON-101"));

        // Duplicate code rejected with 409
        mockMvc.perform(post("/api/events")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.error.code").value("DUPLICATE_EVENT_CODE"));
    }

    @Test
    void rejectsInvalidTicketsPastEventsAndPreservesBookingPriceSnapshot() throws Exception {
        Event upcoming = createEvent(
            "CON-200", "Strings Night", "City Hall", "Concert",
            Instant.now().plus(72, ChronoUnit.HOURS), new BigDecimal("1200.00"), 10
        );
        Event past = createEvent(
            "PAST-1", "Old Gig", "Club", "Concert",
            Instant.now().minus(2, ChronoUnit.HOURS), new BigDecimal("500.00"), 10
        );

        for (String badBody : List.of(
            "{\"tickets\":0}",
            "{\"tickets\":-2}",
            "{\"tickets\":1.5}",
            "{\"tickets\":\"2\"}",
            "{}"
        )) {
            mockMvc.perform(post("/api/events/" + upcoming.getId() + "/book")
                    .header("Authorization", "Bearer " + userToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(badBody))
                .andExpect(status().isBadRequest());
        }

        // Past event cannot be booked
        mockMvc.perform(post("/api/events/" + past.getId() + "/book")
                .header("Authorization", "Bearer " + userToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"tickets\":1}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error.code").value("EVENT_ALREADY_STARTED"));

        // Valid booking snapshots total price (2400)
        mockMvc.perform(post("/api/events/" + upcoming.getId() + "/book")
                .header("Authorization", "Bearer " + userToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"tickets\":2}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.booking.totalPrice").value(2400.00))
            .andExpect(jsonPath("$.seatsAvailable").value(8));

        // Admin raises ticket price; existing booking total must remain 2400
        mockMvc.perform(put("/api/events/" + upcoming.getId())
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"ticketPrice\":3000}"))
            .andExpect(status().isOk());

        mockMvc.perform(get("/api/bookings/me")
                .header("Authorization", "Bearer " + userToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.bookings[0].totalPrice").value(2400.00));

        // Deleting an event with bookings is blocked with 409
        mockMvc.perform(delete("/api/events/" + upcoming.getId())
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.error.code").value("EVENT_HAS_BOOKINGS"));
    }

    @Test
    void enforcesOwnerOnlyCancellationAndAtomicConcurrency() throws Exception {
        Event raceEvent = createEvent(
            "RACE-1", "Limited Show", "Arena", "Concert",
            Instant.now().plus(72, ChronoUnit.HOURS), new BigDecimal("500.00"), 5
        );

        // 8 concurrent requests each booking 2 seats -> strictly 2 succeed (4 seats), 6 fail (409), 1 left
        ExecutorService pool = Executors.newFixedThreadPool(8);
        List<Callable<Integer>> bookTasks = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            String tok = (i % 2 == 0) ? userToken : otherUserToken;
            bookTasks.add(() -> mockMvc.perform(post("/api/events/" + raceEvent.getId() + "/book")
                    .header("Authorization", "Bearer " + tok)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"tickets\":2}"))
                .andReturn().getResponse().getStatus());
        }
        List<Future<Integer>> bookFutures = pool.invokeAll(bookTasks);
        long succeededBooks = 0;
        long conflictBooks = 0;
        for (Future<Integer> f : bookFutures) {
            int status = f.get();
            if (status == 201) succeededBooks++;
            if (status == 409) conflictBooks++;
        }
        assertThat(succeededBooks).isEqualTo(2);
        assertThat(conflictBooks).isEqualTo(6);
        assertThat(eventRepository.findById(raceEvent.getId()).orElseThrow().getSeatsAvailable()).isEqualTo(1);

        // Book 1 seat to test owner-only and concurrent cancellation
        MvcResult singleBook = mockMvc.perform(post("/api/events/" + raceEvent.getId() + "/book")
                .header("Authorization", "Bearer " + userToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"tickets\":1}"))
            .andExpect(status().isCreated())
            .andReturn();
        JsonNode node = objectMapper.readTree(singleBook.getResponse().getContentAsString());
        long bookingId = node.get("booking").get("id").asLong();

        // Admin cannot cancel another user's booking
        mockMvc.perform(post("/api/bookings/" + bookingId + "/cancel")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isForbidden());

        // 5 concurrent cancel requests by owner -> strictly 1 succeeds, 4 fail (409), seats == 1
        List<Callable<Integer>> cancelTasks = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            cancelTasks.add(() -> mockMvc.perform(post("/api/bookings/" + bookingId + "/cancel")
                    .header("Authorization", "Bearer " + userToken))
                .andReturn().getResponse().getStatus());
        }
        List<Future<Integer>> cancelFutures = pool.invokeAll(cancelTasks);
        pool.shutdown();

        long succeededCancels = 0;
        long conflictCancels = 0;
        for (Future<Integer> f : cancelFutures) {
            int status = f.get();
            if (status == 200) succeededCancels++;
            if (status == 409) conflictCancels++;
        }
        assertThat(succeededCancels).isEqualTo(1);
        assertThat(conflictCancels).isEqualTo(4);
        assertThat(eventRepository.findById(raceEvent.getId()).orElseThrow().getSeatsAvailable()).isEqualTo(1);
    }
}
