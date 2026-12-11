package com.taskflow.task.controller;

import com.taskflow.task.dto.ActivityResponse;
import com.taskflow.task.dto.TaskRequest;
import com.taskflow.task.dto.TaskResponse;
import com.taskflow.task.entity.TaskStatus;
import com.taskflow.task.service.TaskService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {

    private final TaskService taskService;

    public TaskController(TaskService taskService) {
        this.taskService = taskService;
    }

    // Görev geçmişi (en yeni en üstte)
    @GetMapping("/{id}/activities")
    public List<ActivityResponse> getActivities(@PathVariable Long id) {
        return taskService.getActivities(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TaskResponse createTask(
            @Valid @RequestBody TaskRequest request,
            Principal principal
    ) {
        return taskService.createTask(request, principal.getName());
    }

    @GetMapping
    public List<TaskResponse> getAllTasks(Principal principal) {
        return taskService.getAllTasks(principal.getName());
    }

    @GetMapping("/{id}")
    public TaskResponse getTaskById(
            @PathVariable Long id,
            Principal principal
    ) {
        return taskService.getTaskById(id, principal.getName());
    }

    @PutMapping("/{id}")
    public TaskResponse updateTask(
            @PathVariable Long id,
            @Valid @RequestBody TaskRequest request,
            Principal principal
    ) {
        return taskService.updateTask(id, request, principal.getName());
    }

    @PatchMapping("/{id}/status")
    public TaskResponse updateTaskStatus(
            @PathVariable Long id,
            @RequestParam TaskStatus status,
            Principal principal
    ) {
        return taskService.updateTaskStatus(
                id,
                status,
                principal.getName()
        );
    }

    @PatchMapping("/{id}/checklist/{index}")
    public TaskResponse toggleChecklistItem(
            @PathVariable Long id,
            @PathVariable int index,
            Principal principal
    ) {
        return taskService.toggleChecklistItem(
                id,
                index,
                principal.getName()
        );
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTask(
            @PathVariable Long id,
            Principal principal
    ) {
        taskService.deleteTask(id, principal.getName());
    }
}
