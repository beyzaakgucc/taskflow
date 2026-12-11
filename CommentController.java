package com.taskflow.task.controller;

import com.taskflow.task.dto.CommentRequest;
import com.taskflow.task.dto.CommentResponse;
import com.taskflow.task.service.CommentService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/tasks/{taskId}/comments")
public class CommentController {

    private final CommentService commentService;

    public CommentController(CommentService commentService) {
        this.commentService = commentService;
    }

    @GetMapping
    public List<CommentResponse> getComments(@PathVariable Long taskId,
                                             Principal principal) {
        return commentService.getComments(taskId, principal.getName());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CommentResponse addComment(@PathVariable Long taskId,
                                      @Valid @RequestBody CommentRequest request,
                                      Principal principal) {
        return commentService.addComment(taskId, request, principal.getName());
    }

    @DeleteMapping("/{commentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteComment(@PathVariable Long taskId,
                              @PathVariable Long commentId,
                              Principal principal) {
        commentService.deleteComment(taskId, commentId, principal.getName());
    }
}
