package com.taskflow.task.service;

import com.taskflow.config.JwtService;
import com.taskflow.task.dto.LoginRequest;
import com.taskflow.task.dto.LoginResponse;
import com.taskflow.task.dto.RegisterRequest;
import com.taskflow.task.dto.UpdateProfileRequest;
import com.taskflow.task.entity.Role;
import com.taskflow.task.entity.User;
import com.taskflow.task.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public LoginResponse register(RegisterRequest request) {

        if (userRepository.findByEmail(request.getEmail()).isPresent()) {
            throw new RuntimeException("Bu e-posta adresi zaten kayıtlı.");
        }

        if (userRepository.findByUsername(request.getUsername()).isPresent()) {
            throw new RuntimeException("Bu kullanıcı adı zaten kullanılıyor.");
        }

        User user = User.builder()
                .name(request.getName())
                .username(request.getUsername())
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .role(Role.USER)
                .build();

        User savedUser = userRepository.save(user);

        String token = jwtService.generateToken(savedUser);

        return toLoginResponse(savedUser, token);
    }

    public LoginResponse login(LoginRequest request) {

        User user = userRepository.findByUsername(request.getUsername())
                .orElseThrow(() ->
                        new RuntimeException("Kullanıcı adı veya şifre hatalı."));

        if (!passwordEncoder.matches(
                request.getPassword(),
                user.getPassword()
        )) {
            throw new RuntimeException("Kullanıcı adı veya şifre hatalı.");
        }

        String token = jwtService.generateToken(user);

        return toLoginResponse(user, token);
    }

    public LoginResponse getProfile(String username) {
        User user = findUser(username);
        return toLoginResponse(user, jwtService.generateToken(user));
    }

    public LoginResponse updateProfile(String currentUsername,
                                       UpdateProfileRequest request) {
        User user = findUser(currentUsername);

        String newUsername = request.getUsername().trim();
        String newEmail = request.getEmail().trim();

        userRepository.findByUsername(newUsername)
                .filter(other -> !other.getId().equals(user.getId()))
                .ifPresent(other -> {
                    throw new RuntimeException("Bu kullanıcı adı zaten kullanılıyor.");
                });

        userRepository.findByEmail(newEmail)
                .filter(other -> !other.getId().equals(user.getId()))
                .ifPresent(other -> {
                    throw new RuntimeException("Bu e-posta adresi zaten kayıtlı.");
                });

        String newPassword = request.getNewPassword();
        if (newPassword != null && !newPassword.isBlank()) {
            String currentPassword = request.getCurrentPassword();
            if (currentPassword == null || !passwordEncoder.matches(
                    currentPassword, user.getPassword())) {
                throw new RuntimeException("Mevcut şifre hatalı.");
            }
            user.setPassword(passwordEncoder.encode(newPassword));
        }

        user.setName(request.getName().trim());
        user.setUsername(newUsername);
        user.setEmail(newEmail);

        User saved = userRepository.save(user);

        // Token'ın subject'i kullanıcı adı; değiştiyse eski token geçersiz
        // kalacağı için yenisini veriyoruz.
        return toLoginResponse(saved, jwtService.generateToken(saved));
    }

    private User findUser(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() ->
                        new RuntimeException("Kullanıcı bulunamadı."));
    }

    private LoginResponse toLoginResponse(User user, String token) {
        return LoginResponse.builder()
                .id(user.getId())
                .name(user.getName())
                .username(user.getUsername())
                .email(user.getEmail())
                .role(user.getRole())
                .token(token)
                .build();
    }
}
