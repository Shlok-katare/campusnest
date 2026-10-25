package com.campusnest.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record GoogleLoginRequestDto(
        @NotBlank(message = "Google credential is required") @Size(max = 8192)
        String credential
) {
}
