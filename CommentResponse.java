package com.taskflow.task.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class CommentResponse {
    private Long id;
    private String content;
    private Long authorId;
    private String authorName;
    private LocalDateTime createdAt;
    // Yorumu isteği yapan kullanıcı silebilir mi? (yazarı ya da admin)
    private boolean canDelete;
}
