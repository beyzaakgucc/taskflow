package com.taskflow.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public SecurityConfig(
            JwtAuthenticationFilter jwtAuthenticationFilter
    ) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http
    ) throws Exception {

        http
                .csrf(csrf -> csrf.disable())

                .cors(cors ->
                        cors.configurationSource(corsConfigurationSource())
                )

                .sessionManagement(session ->
                        session.sessionCreationPolicy(
                                SessionCreationPolicy.STATELESS
                        )
                )

                // Token yoksa veya süresi dolmuşsa 403 yerine 401 dön;
                // frontend 401 görünce kullanıcıyı login sayfasına atıyor.
                .exceptionHandling(exceptions ->
                        exceptions.authenticationEntryPoint(
                                new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)
                        )
                )

                .authorizeHttpRequests(auth -> auth

                        // Login, kayıt ve Spring'in hata sayfası herkese açık
                        // (/error kapalı olursa her hata 403 olarak görünür)
                        .requestMatchers("/api/auth/**", "/error")
                        .permitAll()

                        // Yorum silme herkese açık; yorumu sadece yazarı ya da
                        // admin silebilir (CommentService kontrol ediyor).
                        // Aşağıdaki "DELETE sadece admin" kuralından önce olmalı.
                        .requestMatchers(HttpMethod.DELETE, "/api/tasks/*/comments/*")
                        .authenticated()
                        // Görev ekleme, düzenleme ve silme sadece admin'e açık
                        .requestMatchers(HttpMethod.POST, "/api/tasks")
                        .hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/tasks/**")
                        .hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/tasks/**")
                        .hasRole("ADMIN")

                        // Görüntüleme, durum değiştirme ve checklist işaretleme
                        // tüm giriş yapmış kullanıcılara açık; hangi görevleri
                        // görebilecekleri TaskService içinde kontrol ediliyor.
                        .requestMatchers("/api/tasks/**")
                        .authenticated()

                        // Diğer tüm endpointler giriş ister
                        .anyRequest()
                        .authenticated()
                )

                .addFilterBefore(
                        jwtAuthenticationFilter,
                        UsernamePasswordAuthenticationFilter.class
                );

        return http.build();
    }

    // Frontend localhost'un hangi portunda açılırsa açılsın
    // (5173 doluysa Vite 5174'e geçer) istekler engellenmesin.
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(List.of(
                "http://localhost:*",
                "http://127.0.0.1:*"
        ));
        config.setAllowedMethods(List.of(
                "GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"
        ));
        config.setAllowedHeaders(List.of("*"));

        UrlBasedCorsConfigurationSource source =
                new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
