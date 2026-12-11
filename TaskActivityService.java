package com.taskflow.task.service;

import com.taskflow.task.dto.ActivityResponse;
import com.taskflow.task.entity.Task;
import com.taskflow.task.entity.TaskActivity;
import com.taskflow.task.entity.TaskPriority;
import com.taskflow.task.entity.TaskStatus;
import com.taskflow.task.entity.User;
import com.taskflow.task.repository.TaskActivityRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

// Görev geçmişini kaydeder ve listeler. TaskService her değişiklikte
// buraya kısa bir mesaj bırakır.
@Service
public class TaskActivityService {

    private final TaskActivityRepository activityRepository;

    public TaskActivityService(TaskActivityRepository activityRepository) {
        this.activityRepository = activityRepository;
    }

    public void log(Task task, User user, String message) {
        activityRepository.save(TaskActivity.builder()
                .task(task)
                .user(user)
                .message(message)
                .build());
    }

    @Transactional(readOnly = true)
    public List<ActivityResponse> getActivities(Long taskId) {
        return activityRepository.findByTaskIdOrderByCreatedAtDescIdDesc(taskId)
                .stream()
                .map(activity -> ActivityResponse.builder()
                        .id(activity.getId())
                        .message(activity.getMessage())
                        .userName(activity.getUser().getName())
                        .createdAt(activity.getCreatedAt())
                        .build())
                .toList();
    }

    @Transactional
    public void deleteAllForTask(Long taskId) {
        activityRepository.deleteByTaskId(taskId);
    }

    // Mesajlarda enum yerine Türkçe karşılıklarını göster
    public static String statusText(TaskStatus status) {
        return switch (status) {
            case TODO -> "Yapılacak";
            case IN_PROGRESS -> "Devam Ediyor";
            case IN_REVIEW -> "İncelemede";
            case DONE -> "Tamamlandı";
        };
    }

    public static String priorityText(TaskPriority priority) {
        return switch (priority) {
            case LOW -> "Düşük";
            case MEDIUM -> "Orta";
            case HIGH -> "Yüksek";
            case CRITICAL -> "Kritik";
        };
    }
}
