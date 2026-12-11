package com.taskflow.task.service;

import com.taskflow.exception.TaskAccessDeniedException;
import com.taskflow.exception.TaskNotFoundException;
import com.taskflow.task.dto.ChecklistItemDto;
import com.taskflow.task.dto.TaskRequest;
import com.taskflow.task.dto.TaskResponse;
import com.taskflow.task.entity.ChecklistItem;
import com.taskflow.task.entity.Role;
import com.taskflow.task.entity.Task;
import com.taskflow.task.entity.TaskStatus;
import com.taskflow.task.entity.User;
import com.taskflow.task.repository.TaskRepository;
import com.taskflow.task.repository.UserRepository;
import com.taskflow.task.dto.ActivityResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

import static com.taskflow.task.service.TaskActivityService.priorityText;
import static com.taskflow.task.service.TaskActivityService.statusText;

@Service
public class TaskService {

    private static final DateTimeFormatter DATE_FORMAT =
            DateTimeFormatter.ofPattern("dd.MM.yyyy");

    private final TaskRepository taskRepository;
    private final UserRepository userRepository;
    private final TaskActivityService activityService;
    private final CommentService commentService;

    public TaskService(TaskRepository taskRepository,
                       UserRepository userRepository,
                       TaskActivityService activityService,
                       CommentService commentService) {
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
        this.activityService = activityService;
        this.commentService = commentService;
    }

    public List<ActivityResponse> getActivities(Long taskId) {
        findAnyTask(taskId);
        return activityService.getActivities(taskId);
    }


    @Transactional
    public TaskResponse createTask(TaskRequest request, String username) {
        User owner = getUser(username);

        Task task = Task.builder()
                .title(request.getTitle())
                .description(request.getDescription())
                .category(request.getCategory())
                .status(request.getStatus())
                .priority(request.getPriority())
                .dueDate(request.getDueDate())
                .checklistItems(toEntityChecklist(request.getChecklistItems()))
                .assignedUser(owner)
                .build();

        Task saved = taskRepository.save(task);
        activityService.log(saved, owner, "Görevi oluşturdu");

        return toResponse(saved);
    }

    public List<TaskResponse> getAllTasks(String username) {

        return taskRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public TaskResponse getTaskById(Long id, String username) {
        return toResponse(findAnyTask(id));
    }

    @Transactional
    public TaskResponse updateTask(Long id, TaskRequest request, String username) {
        Task task = findOwnedTask(id, username);

        // Değişiklikleri, alanlar güncellenmeden önce karşılaştır
        List<String> changes = describeChanges(task, request);

        task.setTitle(request.getTitle());
        task.setDescription(request.getDescription());
        task.setCategory(request.getCategory());
        task.setStatus(request.getStatus());
        if (request.getStatus() == TaskStatus.TODO) {
            task.setTakenByUser(null);
        }
        task.setPriority(request.getPriority());
        task.setDueDate(request.getDueDate());

        task.getChecklistItems().clear();
        task.getChecklistItems().addAll(
                toEntityChecklist(request.getChecklistItems())
        );

        Task saved = taskRepository.save(task);

        if (!changes.isEmpty()) {
            User user = getUser(username);
            changes.forEach(change -> activityService.log(saved, user, change));
        }

        return toResponse(saved);
    }

    @Transactional
    public TaskResponse updateTaskStatus(Long taskId,
                                         TaskStatus status,
                                         String username) {
        // Kullanıcılar kendi görevlerinin ve henüz kimsenin almadığı ya da
        // kendilerinin aldığı ortak görevlerin durumunu değiştirebilir.
        User user = getUser(username);
        Task task = findModifiableTask(taskId, user);

        TaskStatus oldStatus = task.getStatus();
        User oldTaker = task.getTakenByUser();

        task.setStatus(status);

        if (status == TaskStatus.TODO) {
            // Görev bırakıldı: tekrar herkes alabilir.
            task.setTakenByUser(null);
        } else if (task.getTakenByUser() == null && isSharedTask(task)
                && user.getRole() != Role.ADMIN) {
            // Ortak görevi başlatan kullanıcı görevi üstlenmiş olur.
            task.setTakenByUser(user);
        }

        Task saved = taskRepository.save(task);

        if (oldTaker == null && saved.getTakenByUser() != null) {
            activityService.log(saved, user, "Görevi üstlendi");
        } else if (oldTaker != null && saved.getTakenByUser() == null) {
            activityService.log(saved, user, "Görevi bıraktı");
        }

        if (oldStatus != status) {
            activityService.log(saved, user,
                    "Durumu " + statusText(oldStatus) + " → "
                            + statusText(status) + " yaptı");
        }

        return toResponse(saved);
    }

    // Kullanıcılar kendi görevlerinin ve ortak görevlerin alt görevlerini
    // işaretleyebilir (başlık/açıklama değiştiremez).
    @Transactional
    public TaskResponse toggleChecklistItem(Long taskId,
                                            int index,
                                            String username) {
        User user = getUser(username);
        Task task = findModifiableTask(taskId, user);
        List<ChecklistItem> items = task.getChecklistItems();

        if (index < 0 || index >= items.size()) {
            throw new RuntimeException("Alt görev bulunamadı.");
        }

        ChecklistItem item = items.get(index);
        item.setDone(!item.isDone());

        Task saved = taskRepository.save(task);

        activityService.log(saved, user,
                "\"" + item.getText() + "\" alt görevini "
                        + (item.isDone() ? "tamamladı" : "geri aldı"));

        return toResponse(saved);
    }

    // Görevle birlikte yorumları ve geçmişi de sil (yabancı anahtarlar
    // görevi gösterdiği için önce onlar silinmeli).
    @Transactional
    public void deleteTask(Long id, String username) {
        Task task = findOwnedTask(id, username);
        commentService.deleteAllForTask(task.getId());
        activityService.deleteAllForTask(task.getId());
        taskRepository.delete(task);
    }

    // Admin'in düzenleme ekranında yaptığı değişiklikleri okunur
    // cümlelere çevirir.
    private List<String> describeChanges(Task task, TaskRequest request) {
        List<String> changes = new ArrayList<>();

        if (!Objects.equals(task.getTitle(), request.getTitle())) {
            changes.add("Başlığı \"" + request.getTitle() + "\" olarak değiştirdi");
        }
        if (task.getStatus() != request.getStatus()) {
            changes.add("Durumu " + statusText(task.getStatus()) + " → "
                    + statusText(request.getStatus()) + " yaptı");
        }
        if (task.getPriority() != request.getPriority()) {
            changes.add("Önceliği " + priorityText(task.getPriority()) + " → "
                    + priorityText(request.getPriority()) + " yaptı");
        }
        if (!Objects.equals(
                task.getDueDate() == null ? null : task.getDueDate().toLocalDate(),
                request.getDueDate() == null ? null : request.getDueDate().toLocalDate())) {
            changes.add(request.getDueDate() == null
                    ? "Bitiş tarihini kaldırdı"
                    : "Bitiş tarihini " + request.getDueDate().format(DATE_FORMAT)
                    + " yaptı");
        }
        if (!Objects.equals(emptyToNull(task.getCategory()),
                emptyToNull(request.getCategory()))) {
            changes.add(emptyToNull(request.getCategory()) == null
                    ? "Kategoriyi kaldırdı"
                    : "Kategoriyi \"" + request.getCategory() + "\" yaptı");
        }
        if (!Objects.equals(emptyToNull(task.getDescription()),
                emptyToNull(request.getDescription()))) {
            changes.add("Açıklamayı güncelledi");
        }

        int oldCount = task.getChecklistItems().size();
        int newCount = request.getChecklistItems() == null
                ? 0 : request.getChecklistItems().size();
        if (newCount > oldCount) {
            changes.add((newCount - oldCount) + " alt görev ekledi");
        } else if (newCount < oldCount) {
            changes.add((oldCount - newCount) + " alt görev kaldırdı");
        }

        return changes;
    }

    private static String emptyToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    private User getUser(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() ->
                        new RuntimeException("Kullanıcı bulunamadı."));
    }

    private boolean isAdmin(String username) {
        return getUser(username).getRole() == Role.ADMIN;
    }

    private Task findAnyTask(Long id) {
        return taskRepository.findById(id)
                .orElseThrow(() -> new TaskNotFoundException(id));
    }

    private boolean isSharedTask(Task task) {
        User owner = task.getAssignedUser();
        return owner != null && owner.getRole() == Role.ADMIN;
    }


    private Task findModifiableTask(Long id, User user) {
        Task task = findAnyTask(id);

        // Admin görev üstlenmez/yürütmez; görevleri sadece düzenleme
        // ekranından (PUT) yönetir.
        if (user.getRole() == Role.ADMIN) {
            throw new TaskAccessDeniedException(
                    "Yönetici görev alamaz; görevi düzenleme ekranından yönetebilirsin.");
        }

        User owner = task.getAssignedUser();
        User taker = task.getTakenByUser();

        boolean isOwner = owner != null && owner.getId().equals(user.getId());
        boolean canTakeShared = isSharedTask(task)
                && (taker == null || taker.getId().equals(user.getId()));

        if (!isOwner && !canTakeShared) {
            throw new TaskAccessDeniedException(taker != null
                    ? "Bu görevi " + taker.getName() + " aldı."
                    : "Bu görev başka bir kullanıcıya ait.");
        }

        return task;
    }


    private Task findOwnedTask(Long id, String username) {
        if (isAdmin(username)) {
            return findAnyTask(id);
        }

        return taskRepository.findByIdAndAssignedUser_Username(id, username)
                .orElseThrow(() ->
                        new TaskNotFoundException(id));
    }

    private List<ChecklistItem> toEntityChecklist(List<ChecklistItemDto> items) {
        List<ChecklistItem> result = new ArrayList<>();

        if (items == null) {
            return result;
        }

        items.forEach(item ->
                result.add(new ChecklistItem(item.getText(), item.isDone()))
        );

        return result;
    }

    private List<ChecklistItemDto> toDtoChecklist(List<ChecklistItem> items) {
        return items.stream()
                .map(item -> ChecklistItemDto.builder()
                        .text(item.getText())
                        .done(item.isDone())
                        .build())
                .toList();
    }

    private TaskResponse toResponse(Task task) {
        User assignedUser = task.getAssignedUser();

        return TaskResponse.builder()
                .id(task.getId())
                .title(task.getTitle())
                .description(task.getDescription())
                .category(task.getCategory())
                .status(task.getStatus())
                .priority(task.getPriority())
                .dueDate(task.getDueDate())
                .checklistItems(toDtoChecklist(task.getChecklistItems()))
                .assignedUserId(
                        assignedUser != null
                                ? assignedUser.getId()
                                : null
                )
                .assignedUserName(
                        assignedUser != null
                                ? assignedUser.getName()
                                : null
                )
                .takenByUserId(
                        task.getTakenByUser() != null
                                ? task.getTakenByUser().getId()
                                : null
                )
                .takenByUserName(
                        task.getTakenByUser() != null
                                ? task.getTakenByUser().getName()
                                : null
                )
                .assignedUserRole(
                        assignedUser != null
                                ? assignedUser.getRole()
                                : null
                )
                .createdAt(task.getCreatedAt())
                .updatedAt(task.getUpdatedAt())
                .build();
    }
}
