package com.taskflow.task.dto;

import com.taskflow.task.entity.Role;
import com.taskflow.task.entity.TaskPriority;
import com.taskflow.task.entity.TaskStatus;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Builder
public class TaskResponse {

    private Long id;
    private String title;
    private String description;
    private String category;
    private TaskStatus status;
    private TaskPriority priority;
    private LocalDateTime dueDate;
    private List<ChecklistItemDto> checklistItems;
    private Long assignedUserId;
    private String assignedUserName;
    private Role assignedUserRole;
    private Long takenByUserId;
    private String takenByUserName;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}