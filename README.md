# StubPass — Event Ticket Booking System

StubPass is a full-stack Event Ticket Booking System built with **React (Vite + Tailwind CSS + React Router)** for the frontend, **Spring Boot 3 (Java 21 + Spring Security JWT + Spring Data JPA)** for the backend, and **PostgreSQL** for relational persistence.

---

## Project Structure

```text
├── backend/                # Spring Boot 3 REST API (Java 21, Maven, PostgreSQL, JPA, Spring Security JWT)
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/stubpass/
│       │   ├── config/     # Jackson strict integer config, DataSeeder
│       │   ├── controller/ # AuthController, EventController, BookingController, HealthController
│       │   ├── dto/        # Jakarta Bean Validation request/response records
│       │   ├── exception/  # AppException & GlobalExceptionHandler
│       │   ├── model/      # User, Event, Booking JPA entities
│       │   ├── repository/ # Spring Data JPA repositories with PESSIMISTIC_WRITE locks
│       │   ├── security/   # JwtService, JwtAuthenticationFilter, SecurityConfig
│       │   └── service/    # AuthService, EventService, BookingService
│       ├── main/resources/application.yml
│       └── test/           # JUnit 5 + MockMvc + Concurrency integration tests
├── frontend/               # React 19 + TypeScript + Vite + Tailwind CSS SPA
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
├── docker-compose.yml      # Local PostgreSQL 16 service
├── start.sh                # Single root script to start PostgreSQL check, Spring Boot & React together
├── .env.example            # Environment variable template
└── README.md
```

---

## Key Architecture & Business Rules

1. **Unique Event Codes**: Enforced at both the service layer and PostgreSQL unique constraint (`uk_events_code`). Duplicates return `409 Conflict`.
2. **Strict Ticket & Seat Validation**: Jakarta Bean Validation + strict Jackson integer deserialization (`JacksonConfig`) reject `0`, negative numbers, decimals (`1.5`), strings (`"2"`), and missing values with `400 Bad Request` without modifying seats.
3. **Past Events Cannot Be Booked**: Booking an event whose start time has passed returns `400 Bad Request` (`EVENT_ALREADY_STARTED`).
4. **Immutable Booking Price Snapshot**: Bookings persist `unit_price` and `total_price` at booking time; later event price updates never alter past bookings.
5. **Owner-Only Pre-Event Cancellation**: Only the booking owner can cancel (even admins get `403 Forbidden`), only before the event starts, and never twice (`409 Conflict`).
6. **Atomic PostgreSQL Row Locking**: Booking and cancellation run inside `@Transactional` methods acquiring `PESSIMISTIC_WRITE` (`SELECT ... FOR UPDATE`) row locks so concurrent requests never oversell or double-return seats.
7. **Event Delete Protection**: Deleting an event with existing bookings is rejected with `409 Conflict` (`EVENT_HAS_BOOKINGS`) to preserve attendee records.

---

## Running on macOS (Step by Step)

### 1. Install Prerequisites
Install Java 21, Maven, Node.js 20+, and PostgreSQL 16 (or Docker Desktop):
```bash
brew install openjdk@21 maven node postgresql@16
```
Make sure Java 21 is on your `PATH`:
```bash
export PATH="/opt/homebrew/opt/openjdk@21/bin:$PATH"
java -version
mvn -version
node -v
```

### 2. Configure `.env`
From the main project folder:
```bash
cp .env.example .env
```
Edit `.env` and set `DB_PASSWORD` and `JWT_SECRET` (at least 16 characters).

### 3. Start PostgreSQL (choose one option)
- **Option A — Docker Desktop**: Simply make sure Docker Desktop is running; `./start.sh` will automatically run `docker compose up -d postgres`.
- **Option B — Local Homebrew PostgreSQL**:
  ```bash
  brew services start postgresql@16
  psql postgres -c "CREATE USER stubpass WITH PASSWORD 'your_db_password';"
  psql postgres -c "CREATE DATABASE stubpass OWNER stubpass;"
  ```

### 4. Start Both Backend & Frontend with One Command
From the main project folder:
```bash
chmod +x start.sh
./start.sh
```
*(Or run `npm run start:all` from the main folder.)*

This automatically verifies PostgreSQL, boots the **Spring Boot backend** on `http://localhost:8080`, waits until `/api/health` is ready, and launches the **React frontend** on `http://localhost:3000`. Press `Control + C` to stop both cleanly.

---

## Running Tests

### Backend (Spring Boot + JUnit 5 + MockMvc + Concurrency Tests)
```bash
cd backend
mvn test
```

### Frontend (Vitest + React Testing Library)
```bash
npm test
```

---

## API Summary

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register normal user (`201`) |
| `POST` | `/api/auth/login` | Public | Log in and receive JWT (`200`) |
| `GET` | `/api/auth/admin-status` | Public | Check if one-time admin setup is unlocked |
| `POST` | `/api/auth/admin-setup` | One-time | Claim initial admin (locks permanently afterward) |
| `GET` | `/api/events` | Auth | List all upcoming events (`?scope=all` for admins) |
| `GET` | `/api/events/search` | Auth | Combinable search (`name`, `venue`, `category`, `fromDate`, `toDate`, `minPrice`, `maxPrice`) |
| `POST` | `/api/events` | Admin | Create event (`201`, `409` on duplicate code) |
| `PUT` | `/api/events/:id` | Admin | Update event (`200`, `409` on duplicate code) |
| `DELETE` | `/api/events/:id` | Admin | Delete unbooked event (`200`, `409` if bookings exist) |
| `POST` | `/api/events/:id/add-seats` | Admin | Add positive whole number of seats (`200`) |
| `POST` | `/api/events/:id/book` | Auth | Atomically book tickets (`201`) |
| `GET` | `/api/bookings/me` | Auth | List signed-in user's bookings (`200`) |
| `POST` | `/api/bookings/:id/cancel` | Owner | Atomically cancel confirmed upcoming booking (`200`) |
