package com.taskflow.exception;

public class CommentNotFoundException extends RuntimeException {
    public CommentNotFoundException(Long id) {
        super("Yorum bulunamadı. ID: " + id);
    }
}
