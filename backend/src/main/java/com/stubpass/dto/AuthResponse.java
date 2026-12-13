package com.stubpass.dto;

public record AuthResponse(
    String token,
    UserDto user
) {}
