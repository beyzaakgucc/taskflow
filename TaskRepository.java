package com.taskflow.task.repository;

import com.taskflow.task.entity.Task;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TaskRepository extends JpaRepository<Task, Long> {

    List<Task> findByAssignedUser_UsernameOrderByCreatedAtDesc(String username);

    Optional<Task> findByIdAndAssignedUser_Username(Long id, String username);

    // Admin için: sistemdeki tüm görevler.
    List<Task> findAllByOrderByCreatedAtDesc();
}
