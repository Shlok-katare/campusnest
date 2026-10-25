package com.campusnest.security;

import com.campusnest.config.AppProperties;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;

/**
 * Checks a Google "ID token" (the credential the Sign in with Google button gives the browser) by asking
 * Google's tokeninfo endpoint, then confirms it was issued for OUR app and is still valid.
 *
 * tokeninfo is simple and fine for a campus-sized app. For heavy traffic, verify the signature locally
 * against Google's published keys instead (google-api-client or nimbus-jose-jwt).
 */
@Component
public class GoogleTokenVerifier {

    private static final String TOKENINFO = "https://oauth2.googleapis.com/tokeninfo?id_token={token}";

    public record GoogleUser(String sub, String email, String name, String picture) {
    }

    private final String clientId;
    private final RestClient http;

    public GoogleTokenVerifier(AppProperties props) {
        this.clientId = props.googleClientId() == null ? "" : props.googleClientId().trim();

        HttpClient jdk = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(jdk);
        factory.setReadTimeout(Duration.ofSeconds(5));
        this.http = RestClient.builder().requestFactory(factory).build();
    }

    public boolean enabled() {
        return !clientId.isEmpty();
    }

    public GoogleUser verify(String idToken) {
        if (!enabled()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Sign-in is not configured on the server (set GOOGLE_CLIENT_ID).");
        }
        Map<String, Object> claims;
        try {
            claims = http.get().uri(TOKENINFO, idToken).retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {
                    });
        } catch (RestClientException e) {
            // Google answers 400 for expired, malformed or tampered tokens.
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Google sign-in could not be verified. Try again.");
        }
        return checkClaims(claims, clientId, System.currentTimeMillis() / 1000);
    }

    /** Pure checks, separated so they can be tested without the network. */
    static GoogleUser checkClaims(Map<String, Object> c, String expectedClientId, long nowEpochSeconds) {
        if (c == null) {
            throw unauthorized("Google sign-in could not be verified. Try again.");
        }
        if (!expectedClientId.equals(text(c, "aud"))) {
            throw unauthorized("This Google sign-in was issued for a different app.");
        }
        String iss = text(c, "iss");
        if (!"accounts.google.com".equals(iss) && !"https://accounts.google.com".equals(iss)) {
            throw unauthorized("Google sign-in could not be verified. Try again.");
        }
        long exp;
        try {
            exp = Long.parseLong(text(c, "exp"));
        } catch (NumberFormatException e) {
            throw unauthorized("Google sign-in could not be verified. Try again.");
        }
        if (exp <= nowEpochSeconds) {
            throw unauthorized("Google sign-in expired. Please try again.");
        }
        if (!"true".equalsIgnoreCase(text(c, "email_verified"))) {
            throw unauthorized("Your Google email address is not verified.");
        }
        String sub = text(c, "sub");
        String email = text(c, "email");
        if (sub.isEmpty() || email.isEmpty()) {
            throw unauthorized("Google sign-in could not be verified. Try again.");
        }
        String name = text(c, "name");
        if (name.isEmpty()) {
            int at = email.indexOf('@');
            name = at > 0 ? email.substring(0, at) : email;
        }
        return new GoogleUser(sub, email, name, text(c, "picture"));
    }

    private static String text(Map<String, Object> c, String key) {
        Object v = c.get(key);
        return v == null ? "" : String.valueOf(v).trim();
    }

    private static ResponseStatusException unauthorized(String message) {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, message);
    }
}
