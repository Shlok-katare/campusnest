package com.campusnest.dto;

import com.campusnest.entity.AppUser;

/** What the website is told about the signed-in person. */
public record UserDto(Long id, String name, String email, String pictureUrl) {

    public static UserDto from(AppUser u) {
        return new UserDto(u.getId(), u.getName(), u.getEmail(), u.getPictureUrl());
    }
}
