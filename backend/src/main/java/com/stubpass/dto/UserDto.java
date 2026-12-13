package com.stubpass.dto;

import com.stubpass.model.User;
import com.stubpass.model.UserRole;

import java.time.Instant;

public record UserDto(
    Long id,
    String name,
    String email,
    UserRole role,
    Instant createdAt
) {
    public static UserDto from(User user) {
        return new UserDto(
            user.getId(),
            user.getName(),
            user.getEmail(),
            user.getRole(),
            user.getCreatedAt()
        );
    }
}
