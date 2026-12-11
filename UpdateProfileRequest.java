package com.taskflow.task.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class UpdateProfileRequest {

    @NotBlank(message = "Ad soyad boş olamaz.")
    private String name;

    @NotBlank(message = "Kullanıcı adı boş olamaz.")
    private String username;

    @NotBlank(message = "E-posta boş olamaz.")
    @Email(message = "Geçerli bir e-posta adresi girin.")
    private String email;

    // Şifre değiştirilmeyecekse ikisi de boş bırakılır.
    private String currentPassword;

    @Size(min = 4, message = "Yeni şifre en az 4 karakter olmalı.")
    private String newPassword;
}
