package com.taskmanager.label;

import com.taskmanager.dto.label.LabelRequest;
import com.taskmanager.dto.label.LabelResponse;
import com.taskmanager.entity.Label;
import com.taskmanager.entity.User;
import com.taskmanager.exception.ConflictException;
import com.taskmanager.exception.ResourceNotFoundException;
import com.taskmanager.mapper.EntityMapper;
import com.taskmanager.repository.LabelRepository;
import com.taskmanager.repository.UserRepository;
import com.taskmanager.service.LabelService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LabelServiceTests {

    @Mock
    private LabelRepository labelRepository;

    @Mock
    private UserRepository userRepository;

    private LabelService labelService;
    private User user;

    @BeforeEach
    void setUp() {
        labelService = new LabelService(labelRepository, userRepository, new EntityMapper());
        user = new User();
        user.setId(1L);
        user.setName("Alex Morgan");
        user.setEmail("alex@example.com");
    }

    @Test
    void getLabelsReturnsMappedLabelsOrderedByName() {
        Label alpha = buildLabel(1L, "Alpha", "#ef4444");
        Label beta = buildLabel(2L, "Beta", "#3b82f6");
        when(labelRepository.findByUserIdOrderByNameAsc(1L)).thenReturn(List.of(alpha, beta));

        List<LabelResponse> responses = labelService.getLabels(1L);

        assertThat(responses).hasSize(2);
        assertThat(responses.get(0).name()).isEqualTo("Alpha");
        assertThat(responses.get(1).name()).isEqualTo("Beta");
    }

    @Test
    void createLabelTrimsNameAppliesDefaultColorAndSaves() {
        LabelRequest request = new LabelRequest("  Urgent  ", " ");
        when(labelRepository.existsByUserIdAndNameIgnoreCase(1L, "Urgent")).thenReturn(false);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(labelRepository.save(any(Label.class))).thenAnswer(invocation -> {
            Label saved = invocation.getArgument(0);
            saved.setId(15L);
            return saved;
        });

        LabelResponse response = labelService.createLabel(1L, request);

        ArgumentCaptor<Label> captor = ArgumentCaptor.forClass(Label.class);
        verify(labelRepository).save(captor.capture());
        assertThat(captor.getValue().getName()).isEqualTo("Urgent");
        assertThat(captor.getValue().getColor()).isEqualTo("#8b5cf6");
        assertThat(response.id()).isEqualTo(15L);
        assertThat(response.color()).isEqualTo("#8b5cf6");
    }

    @Test
    void createLabelThrowsConflictWhenNameExistsIgnoreCase() {
        when(labelRepository.existsByUserIdAndNameIgnoreCase(1L, "Backend")).thenReturn(true);

        assertThatThrownBy(() -> labelService.createLabel(1L, new LabelRequest("  Backend  ", "#ef4444")))
                .isInstanceOf(ConflictException.class)
                .hasMessage("A label with this name already exists.");

        verify(labelRepository, never()).save(any());
    }

    @Test
    void createLabelThrowsWhenUserMissing() {
        when(labelRepository.existsByUserIdAndNameIgnoreCase(1L, "Backend")).thenReturn(false);
        when(userRepository.findById(1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> labelService.createLabel(1L, new LabelRequest("Backend", "#ef4444")))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("User not found.");
    }

    @Test
    void updateLabelUpdatesNameAndColor() {
        Label existing = buildLabel(5L, "Feature", "#6366f1");
        when(labelRepository.findByIdAndUserId(5L, 1L)).thenReturn(Optional.of(existing));
        when(labelRepository.existsByUserIdAndNameIgnoreCase(1L, "Enhancement")).thenReturn(false);
        when(labelRepository.save(existing)).thenReturn(existing);

        LabelResponse response = labelService.updateLabel(1L, 5L, new LabelRequest("  Enhancement  ", "#10b981"));

        assertThat(response.name()).isEqualTo("Enhancement");
        assertThat(response.color()).isEqualTo("#10b981");
        verify(labelRepository).save(existing);
    }

    @Test
    void updateLabelAllowsSameNameCaseChangeWithoutDuplicateConflict() {
        Label existing = buildLabel(5L, "feature", "#6366f1");
        when(labelRepository.findByIdAndUserId(5L, 1L)).thenReturn(Optional.of(existing));
        when(labelRepository.save(existing)).thenReturn(existing);

        LabelResponse response = labelService.updateLabel(1L, 5L, new LabelRequest("Feature", null));

        assertThat(response.name()).isEqualTo("Feature");
        assertThat(response.color()).isEqualTo("#6366f1");
        verify(labelRepository, never()).existsByUserIdAndNameIgnoreCase(any(), any());
    }

    @Test
    void updateLabelThrowsConflictWhenRenamingToAnotherExistingLabel() {
        Label existing = buildLabel(5L, "Feature", "#6366f1");
        when(labelRepository.findByIdAndUserId(5L, 1L)).thenReturn(Optional.of(existing));
        when(labelRepository.existsByUserIdAndNameIgnoreCase(1L, "Bug")).thenReturn(true);

        assertThatThrownBy(() -> labelService.updateLabel(1L, 5L, new LabelRequest("Bug", "#ef4444")))
                .isInstanceOf(ConflictException.class)
                .hasMessage("A label with this name already exists.");

        verify(labelRepository, never()).save(any());
    }

    @Test
    void updateLabelThrowsWhenMissingOrNotOwned() {
        when(labelRepository.findByIdAndUserId(99L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> labelService.updateLabel(1L, 99L, new LabelRequest("Bug", "#ef4444")))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Label not found.");
    }

    @Test
    void deleteLabelDeletesOwnedLabel() {
        Label existing = buildLabel(7L, "Temp", "#6366f1");
        when(labelRepository.findByIdAndUserId(7L, 1L)).thenReturn(Optional.of(existing));

        labelService.deleteLabel(1L, 7L);

        verify(labelRepository).delete(existing);
    }

    @Test
    void deleteLabelThrowsWhenMissingOrNotOwned() {
        when(labelRepository.findByIdAndUserId(7L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> labelService.deleteLabel(1L, 7L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Label not found.");

        verify(labelRepository, never()).delete(any());
    }

    private Label buildLabel(Long id, String name, String color) {
        Label label = new Label();
        label.setId(id);
        label.setUser(user);
        label.setName(name);
        label.setColor(color);
        return label;
    }
}
