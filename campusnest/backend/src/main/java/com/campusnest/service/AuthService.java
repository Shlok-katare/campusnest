package com.campusnest.service;

import com.campusnest.dto.AuthResponseDto;
import com.campusnest.dto.UserDto;
import com.campusnest.entity.AppUser;
import com.campusnest.repository.AppUserRepository;
import com.campusnest.security.GoogleTokenVerifier;
import com.campusnest.security.GoogleTokenVerifier.GoogleUser;
import com.campusnest.security.SessionTokens;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.OptionalLong;

@Service
public class AuthService {

    private static final String BEARER = "Bearer ";

    private final GoogleTokenVerifier google;
    private final SessionTokens tokens;
    private final AppUserRepository users;

    public AuthService(GoogleTokenVerifier google, SessionTokens tokens, AppUserRepository users) {
        this.google = google;
        this.tokens = tokens;
        this.users = users;
    }

    /** Verifies the Google credential, creates the account on first visit, and returns a CampusNest session. */
    @Transactional
    public AuthResponseDto loginWithGoogle(String credential) {
        requireConfigured();
        GoogleUser g = google.verify(credential);

        AppUser user = users.findByGoogleSub(g.sub()).orElseGet(AppUser::new);
        user.setGoogleSub(g.sub());
        user.setEmail(clamp(g.email(), 254));
        user.setName(clamp(g.name(), 120));
        user.setPictureUrl(g.picture().isEmpty() ? null : clamp(g.picture(), 500));
        user.setLastLoginAt(Instant.now());
        AppUser saved = users.save(user);

        return new AuthResponseDto(tokens.issue(saved.getId()), UserDto.from(saved));
    }

    /**
     * Sign-in is "in use" as soon as either GOOGLE_CLIENT_ID or JWT_SECRET is set. A half-finished setup then
     * fails closed (503 with a clear message) instead of silently leaving posting open.
     */
    public boolean signInInUse() {
        return google.enabled() || tokens.hasSecret();
    }

    /**
     * Who is making a write request (post a listing, reserve a bed)?
     * - Sign-in not set up at all: anonymous is allowed, returns null.
     * - Sign-in set up: a valid session is required, returns the user id or throws 401/503.
     */
    @Transactional(readOnly = true)
    public Long writerId(String authorizationHeader) {
        if (!signInInUse()) {
            return null;
        }
        return requireUser(authorizationHeader).getId();
    }

    /** Resolves "Authorization: Bearer <token>" to a user, or throws 401. */
    @Transactional(readOnly = true)
    public AppUser requireUser(String authorizationHeader) {
        requireConfigured();
        if (authorizationHeader == null || !authorizationHeader.startsWith(BEARER)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please sign in to continue.");
        }
        OptionalLong userId = tokens.verify(authorizationHeader.substring(BEARER.length()).trim());
        if (userId.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Your session has expired. Please sign in again.");
        }
        return users.findById(userId.getAsLong())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "Your session has expired. Please sign in again."));
    }

    private void requireConfigured() {
        if (!tokens.enabled() || !google.enabled()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Sign-in is not configured on the server (set GOOGLE_CLIENT_ID and JWT_SECRET).");
        }
    }

    private static String clamp(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }
}
