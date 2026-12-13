package com.stubpass.repository;

import com.stubpass.model.Booking;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    @Query("SELECT b FROM Booking b JOIN FETCH b.event WHERE b.user.id = :userId ORDER BY b.bookedAt DESC, b.id DESC")
    List<Booking> findByUserIdWithEvent(@Param("userId") Long userId);

    long countByEventId(Long eventId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM Booking b JOIN FETCH b.event JOIN FETCH b.user WHERE b.id = :id")
    Optional<Booking> findByIdForUpdate(@Param("id") Long id);
}
