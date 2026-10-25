package com.campusnest.security;

import com.campusnest.config.AppProperties;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Base64;
import java.util.OptionalLong;

/**
 * Issues and checks the CampusNest session token sent as "Authorization: Bearer ...".
 *
 * Format: base64url("userId.expiryEpochSeconds") + "." + base64url(HMAC-SHA256 of that text).
 * Uses only the JDK, so there is no library to keep up to date. Tokens cannot be forged without JWT_SECRET.
 * To end every session at once, change JWT_SECRET.
 */
@Component
public class SessionTokens {

    static final Duration TTL = Duration.ofDays(7);
    static final int MIN_SECRET_BYTES = 32;

    private final byte[] secret;

    public SessionTokens(AppProperties props) {
        String s = props.jwtSecret() == null ? "" : props.jwtSecret().trim();
        this.secret = s.getBytes(StandardCharsets.UTF_8);
    }

    /** True when any JWT_SECRET was set, even a too-short one. Used to tell "sign-in intended" from "not set up". */
    public boolean hasSecret() {
        return secret.length > 0;
    }

    /** False when JWT_SECRET is missing or too short. Sign-in endpoints then answer 503. */
    public boolean enabled() {
        return secret.length >= MIN_SECRET_BYTES;
    }

    public String issue(long userId) {
        return issue(userId, java.time.Instant.now().plus(TTL).getEpochSecond());
    }

    String issue(long userId, long expiresAtEpochSeconds) {
        requireEnabled();
        String payload = userId + "." + expiresAtEpochSeconds;
        return b64(payload.getBytes(StandardCharsets.UTF_8)) + "." + b64(hmac(payload));
    }

    /** Returns the user id, or empty if the token is malformed, tampered with, or expired. */
    public OptionalLong verify(String token) {
        return verify(token, java.time.Instant.now().getEpochSecond());
    }

    OptionalLong verify(String token, long nowEpochSeconds) {
        if (!enabled() || token == null) {
            return OptionalLong.empty();
        }
        try {
            int dot = token.indexOf('.');
            if (dot <= 0 || dot == token.length() - 1) {
                return OptionalLong.empty();
            }
            String payload = new String(Base64.getUrlDecoder().decode(token.substring(0, dot)), StandardCharsets.UTF_8);
            byte[] givenMac = Base64.getUrlDecoder().decode(token.substring(dot + 1));

            if (!MessageDigest.isEqual(hmac(payload), givenMac)) {
                return OptionalLong.empty();
            }
            int split = payload.indexOf('.');
            if (split <= 0) {
                return OptionalLong.empty();
            }
            long userId = Long.parseLong(payload.substring(0, split));
            long expires = Long.parseLong(payload.substring(split + 1));
            if (expires <= nowEpochSeconds) {
                return OptionalLong.empty();
            }
            return OptionalLong.of(userId);
        } catch (IllegalArgumentException e) { // bad base64 or non-numeric payload
            return OptionalLong.empty();
        }
    }

    private void requireEnabled() {
        if (!enabled()) {
            throw new IllegalStateException("JWT_SECRET must be at least " + MIN_SECRET_BYTES + " characters");
        }
    }

    private byte[] hmac(String text) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            return mac.doFinal(text.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HMAC unavailable", e);
        }
    }

    private static String b64(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
