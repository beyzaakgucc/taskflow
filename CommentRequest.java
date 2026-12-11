package com.taskflow.task.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CommentRequest {

    @NotBlank(message = "Yorum boş olamaz.")
    @Size(max = 1000, message = "Yorum en fazla 1000 karakter olabilir.")
    private String content;
}
