package com.taskflow.task.controller;

import com.taskflow.task.dto.LoginRequest;
import com.taskflow.task.dto.LoginResponse;
import com.taskflow.task.dto.RegisterRequest;
import com.taskflow.task.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

// CORS ayarı SecurityConfig içinde merkezi olarak yapılıyor.
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public LoginResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }
}
