package com.taskmanager.repository;

import com.taskmanager.entity.Task;
import com.taskmanager.entity.TaskStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface TaskRepository extends JpaRepository<Task, Long>, JpaSpecificationExecutor<Task> {
    Optional<Task> findByIdAndUserId(Long id, Long userId);
    List<Task> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<Task> findByUserIdAndProjectIdOrderByPositionAscCreatedAtDesc(Long userId, Long projectId);
    List<Task> findByUserIdAndProjectIsNullOrderByCreatedAtDesc(Long userId);

    long countByUserId(Long userId);
    long countByUserIdAndStatus(Long userId, TaskStatus status);
    long countByProjectId(Long projectId);
    long countByProjectIdAndStatus(Long projectId, TaskStatus status);

    @Query("""
            SELECT COUNT(t) FROM Task t
            WHERE t.user.id = :userId
              AND t.status <> com.taskmanager.entity.TaskStatus.COMPLETED
              AND t.dueDate < :today
            """)
    long countOverdueByUserId(@Param("userId") Long userId, @Param("today") LocalDate today);

    @Query("""
            SELECT COUNT(t) FROM Task t
            WHERE t.user.id = :userId
              AND t.dueDate = :today
            """)
    long countTodayByUserId(@Param("userId") Long userId, @Param("today") LocalDate today);

    @Query("""
            SELECT t FROM Task t
            WHERE t.user.id = :userId
              AND t.status <> com.taskmanager.entity.TaskStatus.COMPLETED
              AND t.dueDate IS NOT NULL
              AND t.dueDate >= :fromDate
            ORDER BY t.dueDate ASC, t.dueTime ASC
            """)
    List<Task> findUpcomingByUserId(@Param("userId") Long userId, @Param("fromDate") LocalDate fromDate);

    List<Task> findByUserIdAndCompletedAtBetween(Long userId, Instant start, Instant end);
}
