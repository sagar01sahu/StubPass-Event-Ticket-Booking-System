package com.stubpass.controller;

import com.stubpass.dto.AuthResponse;
import com.stubpass.dto.LoginRequest;
import com.stubpass.dto.RegisterRequest;
import com.stubpass.exception.AppException;
import com.stubpass.service.AuthService;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final String SESSION_COOKIE = "stubpass_session";
    private static final long MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(
        @Valid @RequestBody RegisterRequest request,
        HttpServletResponse response
    ) {
        AuthResponse result = authService.register(request);
        setSessionCookie(response, result.token());
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
        @Valid @RequestBody LoginRequest request,
        HttpServletResponse response
    ) {
        AuthResponse result = authService.login(request);
        setSessionCookie(response, result.token());
        return ResponseEntity.ok(result);
    }

    @GetMapping("/admin-status")
    public Map<String, Boolean> adminStatus() {
        return Map.of("needsAdminSetup", authService.needsAdminSetup());
    }

    @PostMapping("/admin-setup")
    public ResponseEntity<AuthResponse> adminSetup(
        @Valid @RequestBody RegisterRequest request,
        HttpServletResponse response
    ) {
        AuthResponse result = authService.setupInitialAdmin(request);
        setSessionCookie(response, result.token());
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @PostMapping("/session")
    public ResponseEntity<Map<String, Object>> restoreSession(
        HttpServletRequest request,
        HttpServletResponse response
    ) {
        if (!verifyCsrfHeaderOrOrigin(request)) {
            throw AppException.unauthorized("UNAUTHORIZED", "Invalid session restore request");
        }

        String token = extractCookie(request, SESSION_COOKIE);
        if (token == null || token.isBlank()) {
            return ResponseEntity.ok(unauthenticatedBody());
        }

        try {
            AuthResponse refreshed = authService.refreshSessionFromToken(token);
            setSessionCookie(response, refreshed.token());
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("authenticated", true);
            body.put("token", refreshed.token());
            body.put("user", refreshed.user());
            return ResponseEntity.ok(body);
        } catch (Exception ex) {
            clearSessionCookie(response);
            return ResponseEntity.ok(unauthenticatedBody());
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, Boolean>> logout(
        HttpServletRequest request,
        HttpServletResponse response
    ) {
        if (!verifyCsrfHeaderOrOrigin(request)) {
            throw AppException.unauthorized("UNAUTHORIZED", "Invalid logout request");
        }
        clearSessionCookie(response);
        return ResponseEntity.ok(Map.of("loggedOut", true));
    }

    private Map<String, Object> unauthenticatedBody() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("authenticated", false);
        body.put("token", null);
        body.put("user", null);
        return body;
    }

    private void setSessionCookie(HttpServletResponse response, String token) {
        String encoded = URLEncoder.encode(token, StandardCharsets.UTF_8);
        response.addHeader(
            HttpHeaders.SET_COOKIE,
            SESSION_COOKIE + "=" + encoded
                + "; Path=/api/auth; Max-Age=" + MAX_AGE_SECONDS
                + "; HttpOnly; Secure; SameSite=None; Partitioned"
        );
    }

    private void clearSessionCookie(HttpServletResponse response) {
        response.addHeader(
            HttpHeaders.SET_COOKIE,
            SESSION_COOKIE + "=; Path=/api/auth; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned"
        );
    }

    private String extractCookie(HttpServletRequest request, String name) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) return null;
        for (Cookie cookie : cookies) {
            if (name.equals(cookie.getName())) {
                return URLDecoder.decode(cookie.getValue(), StandardCharsets.UTF_8);
            }
        }
        return null;
    }

    private boolean verifyCsrfHeaderOrOrigin(HttpServletRequest request) {
        if ("XMLHttpRequest".equals(request.getHeader("X-Requested-With"))) {
            return true;
        }
        String origin = request.getHeader("Origin");
        String host = request.getHeader("X-Forwarded-Host");
        if (host == null || host.isBlank()) {
            host = request.getHeader("Host");
        }
        if (origin != null && host != null) {
            try {
                URI uri = URI.create(origin);
                String originHost = uri.getPort() > 0 ? uri.getHost() + ":" + uri.getPort() : uri.getHost();
                return host.equalsIgnoreCase(originHost);
            } catch (IllegalArgumentException ignored) {
                return false;
            }
        }
        return false;
    }
}
