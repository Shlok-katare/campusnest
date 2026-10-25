package com.campusnest.controller;

import com.campusnest.dto.AuthResponseDto;
import com.campusnest.dto.GoogleLoginRequestDto;
import com.campusnest.dto.UserDto;
import com.campusnest.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    /** Exchanges the Google credential from the Sign in with Google button for a CampusNest session token. */
    @PostMapping("/google")
    public AuthResponseDto google(@Valid @RequestBody GoogleLoginRequestDto request) {
        return auth.loginWithGoogle(request.credential());
    }

    /** Who am I? Also how the website checks that a stored session is still valid. */
    @GetMapping("/me")
    public UserDto me(@RequestHeader(value = "Authorization", required = false) String authorization) {
        return UserDto.from(auth.requireUser(authorization));
    }
}
