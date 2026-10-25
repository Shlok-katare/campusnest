package com.campusnest.controller;

import com.campusnest.dto.EscrowResponseDto;
import com.campusnest.dto.ReservationRequestDto;
import com.campusnest.service.AuthService;
import com.campusnest.service.EscrowService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/escrow")
public class EscrowController {

    private final EscrowService escrow;
    private final AuthService auth;

    public EscrowController(EscrowService escrow, AuthService auth) {
        this.escrow = escrow;
        this.auth = auth;
    }

    @PostMapping("/reserve")
    @ResponseStatus(HttpStatus.CREATED)
    public EscrowResponseDto reserve(@Valid @RequestBody ReservationRequestDto request,
                                     @RequestHeader(value = "Authorization", required = false) String authorization) {
        return escrow.reserve(request, auth.writerId(authorization));
    }
}
