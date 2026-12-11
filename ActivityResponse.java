package com.taskflow.task.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class ActivityResponse {
    private Long id;
    private String message;
    private String userName;
    private LocalDateTime createdAt;
}
