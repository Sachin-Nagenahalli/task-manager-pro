package com.taskmanager.repository;

import com.taskmanager.entity.Subtask;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface SubtaskRepository extends JpaRepository<Subtask, Long> {
    Optional<Subtask> findByIdAndTaskId(Long id, Long taskId);
}
