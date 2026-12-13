package com.stubpass.service;

import com.stubpass.dto.AuthResponse;
import com.stubpass.dto.LoginRequest;
import com.stubpass.dto.RegisterRequest;
import com.stubpass.dto.UserDto;
import com.stubpass.exception.AppException;
import com.stubpass.model.User;
import com.stubpass.model.UserRole;
import com.stubpass.repository.UserRepository;
import com.stubpass.security.JwtService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final String adminEnvEmail;
    private final String adminEnvPassword;

    public AuthService(
        UserRepository userRepository,
        PasswordEncoder passwordEncoder,
        JwtService jwtService,
        @Value("${app.admin.email:}") String adminEnvEmail,
        @Value("${app.admin.password:}") String adminEnvPassword
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.adminEnvEmail = adminEnvEmail != null ? adminEnvEmail.trim() : "";
        this.adminEnvPassword = adminEnvPassword != null ? adminEnvPassword.trim() : "";
    }

    public boolean isAdminEnvConfigured() {
        return !adminEnvEmail.isEmpty() && !adminEnvPassword.isEmpty();
    }

    public boolean needsAdminSetup() {
        return !isAdminEnvConfigured() && userRepository.countByRole(UserRole.ADMIN) == 0;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw AppException.conflict("EMAIL_EXISTS", "An account with this email already exists");
        }

        User user = new User();
        user.setName(request.name().trim());
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        // Public registration always creates a normal user
        user.setRole(UserRole.USER);

        User saved = userRepository.save(user);
        String token = jwtService.generateToken(saved);
        return new AuthResponse(token, UserDto.from(saved));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
            .orElseThrow(() -> AppException.unauthorized("INVALID_CREDENTIALS", "Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw AppException.unauthorized("INVALID_CREDENTIALS", "Invalid email or password");
        }

        String token = jwtService.generateToken(user);
        return new AuthResponse(token, UserDto.from(user));
    }

    @Transactional
    public synchronized AuthResponse setupInitialAdmin(RegisterRequest request) {
        if (isAdminEnvConfigured()) {
            throw AppException.forbidden(
                "ADMIN_SETUP_LOCKED",
                "Admin account is configured via environment variables"
            );
        }
        if (userRepository.countByRole(UserRole.ADMIN) > 0) {
            throw AppException.forbidden(
                "ADMIN_SETUP_LOCKED",
                "An admin account has already been configured"
            );
        }

        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw AppException.conflict("EMAIL_EXISTS", "An account with this email already exists");
        }

        User admin = new User();
        admin.setName(request.name().trim());
        admin.setEmail(normalizedEmail);
        admin.setPasswordHash(passwordEncoder.encode(request.password()));
        admin.setRole(UserRole.ADMIN);

        User saved = userRepository.save(admin);
        String token = jwtService.generateToken(saved);
        return new AuthResponse(token, UserDto.from(saved));
    }

    @Transactional(readOnly = true)
    public AuthResponse refreshSessionFromToken(String token) {
        Long userId = jwtService.extractUserId(token);
        User user = userRepository.findById(userId)
            .orElseThrow(() -> AppException.unauthorized("UNAUTHORIZED", "User account no longer exists"));
        String refreshedToken = jwtService.generateToken(user);
        return new AuthResponse(refreshedToken, UserDto.from(user));
    }
}
