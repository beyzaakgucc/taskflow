package com.taskflow.task.dto;

import com.taskflow.task.entity.Role;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class LoginResponse {

    private Long id;
    private String name;
    private String username;
    private String email;
    private Role role;
    private String token;
}