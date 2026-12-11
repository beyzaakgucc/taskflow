package com.taskflow.task.service;

import com.taskflow.exception.CommentNotFoundException;
import com.taskflow.exception.TaskAccessDeniedException;
import com.taskflow.exception.TaskNotFoundException;
import com.taskflow.task.dto.CommentRequest;
import com.taskflow.task.dto.CommentResponse;
import com.taskflow.task.entity.Role;
import com.taskflow.task.entity.Task;
import com.taskflow.task.entity.TaskComment;
import com.taskflow.task.entity.User;
import com.taskflow.task.repository.TaskCommentRepository;
import com.taskflow.task.repository.TaskRepository;
import com.taskflow.task.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

// Görev yorumları. Herkes tüm görevleri görebildiği için giriş yapmış
// her kullanıcı yorum yazabilir; yorumu sadece yazarı ya da admin siler.
@Service
public class CommentService {

    private final TaskCommentRepository commentRepository;
    private final TaskRepository taskRepository;
    private final UserRepository userRepository;

    public CommentService(TaskCommentRepository commentRepository,
                          TaskRepository taskRepository,
                          UserRepository userRepository) {
        this.commentRepository = commentRepository;
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<CommentResponse> getComments(Long taskId, String username) {
        User user = getUser(username);
        ensureTaskExists(taskId);

        return commentRepository.findByTaskIdOrderByCreatedAtAscIdAsc(taskId)
                .stream()
                .map(comment -> toResponse(comment, user))
                .toList();
    }

    @Transactional
    public CommentResponse addComment(Long taskId,
                                      CommentRequest request,
                                      String username) {
        User user = getUser(username);
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new TaskNotFoundException(taskId));

        TaskComment comment = commentRepository.save(TaskComment.builder()
                .task(task)
                .author(user)
                .content(request.getContent().trim())
                .build());

        return toResponse(comment, user);
    }

    @Transactional
    public void deleteComment(Long taskId, Long commentId, String username) {
        User user = getUser(username);
        TaskComment comment = commentRepository
                .findByIdAndTaskId(commentId, taskId)
                .orElseThrow(() -> new CommentNotFoundException(commentId));

        if (!canDelete(comment, user)) {
            throw new TaskAccessDeniedException(
                    "Sadece kendi yorumunu silebilirsin.");
        }

        commentRepository.delete(comment);
    }

    @Transactional
    public void deleteAllForTask(Long taskId) {
        commentRepository.deleteByTaskId(taskId);
    }

    private boolean canDelete(TaskComment comment, User user) {
        return user.getRole() == Role.ADMIN
                || comment.getAuthor().getId().equals(user.getId());
    }

    private void ensureTaskExists(Long taskId) {
        if (!taskRepository.existsById(taskId)) {
            throw new TaskNotFoundException(taskId);
        }
    }

    private User getUser(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() ->
                        new RuntimeException("Kullanıcı bulunamadı."));
    }

    private CommentResponse toResponse(TaskComment comment, User viewer) {
        return CommentResponse.builder()
                .id(comment.getId())
                .content(comment.getContent())
                .authorId(comment.getAuthor().getId())
                .authorName(comment.getAuthor().getName())
                .createdAt(comment.getCreatedAt())
                .canDelete(canDelete(comment, viewer))
                .build();
    }
}
