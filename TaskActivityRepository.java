package com.taskflow.task.repository;

import com.taskflow.task.entity.TaskActivity;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TaskActivityRepository extends JpaRepository<TaskActivity, Long> {

    // Kullanıcıyı aynı sorguda getir (N+1 sorgu olmasın)
    @EntityGraph(attributePaths = "user")
    List<TaskActivity> findByTaskIdOrderByCreatedAtDescIdDesc(Long taskId);

    void deleteByTaskId(Long taskId);
}
