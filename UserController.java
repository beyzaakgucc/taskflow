package com.taskflow.task.controller;

import com.taskflow.task.dto.LoginResponse;
import com.taskflow.task.dto.UpdateProfileRequest;
import com.taskflow.task.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;

// Giriş yapmış kullanıcının kendi profili.
@RestController
@RequestMapping("/api/users/me")
public class UserController {

    private final AuthService authService;

    public UserController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping
    public LoginResponse getProfile(Principal principal) {
        return authService.getProfile(principal.getName());
    }

    // Kullanıcı adı değişebileceği için yeni bir token döner.
    @PutMapping
    public LoginResponse updateProfile(
            @Valid @RequestBody UpdateProfileRequest request,
            Principal principal
    ) {
        return authService.updateProfile(principal.getName(), request);
    }
}
