package com.taskflow.task.dto;

import com.taskflow.task.entity.TaskPriority;
import com.taskflow.task.entity.TaskStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
public class TaskRequest {

    @NotBlank(message = "Görev başlığı boş olamaz.")
    private String title;

    private String description;

    private String category;

    @NotNull(message = "Görev durumu boş olamaz.")
    private TaskStatus status;

    @NotNull(message = "Görev önceliği boş olamaz.")
    private TaskPriority priority;

    private LocalDateTime dueDate;

    private List<ChecklistItemDto> checklistItems;
}