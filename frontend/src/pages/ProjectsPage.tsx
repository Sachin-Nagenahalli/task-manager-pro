import { useCallback, useContext, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Archive,
  Calendar,
  CheckCircle2,
  Circle,
  FolderKanban,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Input } from '../components/common/Input';
import { Modal } from '../components/common/Modal';
import { Header } from '../components/layout/Header';
import { TasksContext } from '../context/contexts';
import { extractApiErrorMessage } from '../services/apiClient';
import { projectService } from '../services/projectService';
import { taskService } from '../services/taskService';
import type { ProjectRequest, ProjectResponse, TaskResponse } from '../types/api';
import { formatDisplayDate } from '../utils/dateUtils';

const COLOR_PRESETS = [
  '#6366f1',
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
];

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

interface ProjectFormErrors {
  name?: string;
  description?: string;
  color?: string;
  form?: string;
}

const PRIORITY_BADGE_CLASSES: Record<TaskResponse['priority'], string> = {
  URGENT:
    'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  HIGH:
    'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  MEDIUM:
    'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  LOW:
    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function ProjectsPage() {
  const tasksContext = useContext(TasksContext);
  const descriptionId = useId();
  const archivedId = useId();

  const [projects, setProjects] = useState<ProjectResponse[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [projectTasks, setProjectTasks] = useState<TaskResponse[]>([]);
  const [showArchived, setShowArchived] = useState(true);

  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectResponse | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#6366f1');
  const [deadline, setDeadline] = useState('');
  const [archived, setArchived] = useState(false);
  const [formErrors, setFormErrors] = useState<ProjectFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ProjectResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [togglingTaskId, setTogglingTaskId] = useState<number | null>(null);

  const fetchProjects = useCallback(async () => {
    setIsLoadingProjects(true);
    setProjectsError(null);
    try {
      const data = await projectService.getProjects();
      setProjects(data);
    } catch (err) {
      setProjectsError(extractApiErrorMessage(err, 'Failed to load projects.'));
    } finally {
      setIsLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    projectService
      .getProjects()
      .then((data) => {
        if (!active) return;
        setProjects(data);
        setProjectsError(null);
      })
      .catch((err) => {
        if (!active) return;
        setProjectsError(extractApiErrorMessage(err, 'Failed to load projects.'));
      })
      .finally(() => {
        if (active) setIsLoadingProjects(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadProjectTasks = useCallback(async (projectId: number) => {
    setSelectedProjectId(projectId);
    setIsLoadingTasks(true);
    setTasksError(null);
    try {
      const page = await taskService.getTasks({ projectId, size: 100 });
      setProjectTasks(page.content);
    } catch (err) {
      setTasksError(extractApiErrorMessage(err, 'Failed to load project tasks.'));
      setProjectTasks([]);
    } finally {
      setIsLoadingTasks(false);
    }
  }, []);

  const visibleProjects = useMemo(() => {
    if (showArchived) return projects;
    return projects.filter((project) => !project.archived);
  }, [projects, showArchived]);

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  function openCreateModal() {
    setEditingProject(null);
    setName('');
    setDescription('');
    setColor('#6366f1');
    setDeadline('');
    setArchived(false);
    setFormErrors({});
    setIsModalOpen(true);
  }

  function openEditModal(project: ProjectResponse) {
    setEditingProject(project);
    setName(project.name);
    setDescription(project.description ?? '');
    setColor(project.color || '#6366f1');
    setDeadline(project.deadline ?? '');
    setArchived(project.archived);
    setFormErrors({});
    setIsModalOpen(true);
  }

  async function handleSaveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedDesc = description.trim();
    const trimmedColor = color.trim();

    const nextErrors: ProjectFormErrors = {};
    if (!trimmedName) {
      nextErrors.name = 'Project name is required.';
    } else if (trimmedName.length < 2 || trimmedName.length > 140) {
      nextErrors.name = 'Project name must be between 2 and 140 characters.';
    }
    if (trimmedDesc.length > 1000) {
      nextErrors.description = 'Description must be at most 1000 characters.';
    }
    if (!HEX_COLOR_REGEX.test(trimmedColor)) {
      nextErrors.color = 'Color must be a valid hex value like #6366f1.';
    }

    if (nextErrors.name || nextErrors.description || nextErrors.color) {
      setFormErrors(nextErrors);
      return;
    }

    const payload: ProjectRequest = {
      name: trimmedName,
      description: trimmedDesc || undefined,
      color: trimmedColor,
      deadline: deadline || null,
      archived,
    };

    setIsSubmitting(true);
    setFormErrors({});
    try {
      if (editingProject) {
        const updated = await projectService.updateProject(editingProject.id, payload);
        setProjects((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
        setSuccessMessage(`Project "${updated.name}" updated.`);
      } else {
        const created = await projectService.createProject(payload);
        setProjects((prev) => [created, ...prev]);
        setSuccessMessage(`Project "${created.name}" created.`);
      }
      setIsModalOpen(false);
      if (tasksContext?.refreshTasks) {
        void tasksContext.refreshTasks();
      }
    } catch (err) {
      setFormErrors({
        form: extractApiErrorMessage(err, 'Failed to save project.'),
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setProjectsError(null);
    try {
      await projectService.deleteProject(deleteTarget.id);
      setProjects((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      if (selectedProjectId === deleteTarget.id) {
        setSelectedProjectId(null);
        setProjectTasks([]);
      }
      setSuccessMessage(`Project "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      if (tasksContext?.refreshTasks) {
        void tasksContext.refreshTasks();
      }
    } catch (err) {
      setProjectsError(extractApiErrorMessage(err, 'Failed to delete project.'));
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleToggleTask(task: TaskResponse) {
    setTogglingTaskId(task.id);
    setTasksError(null);
    try {
      const updated = await taskService.toggleTask(task.id);
      setProjectTasks((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      const refreshedProjects = await projectService.getProjects();
      setProjects(refreshedProjects);
      if (tasksContext?.refreshTasks) {
        void tasksContext.refreshTasks();
      }
    } catch (err) {
      setTasksError(extractApiErrorMessage(err, 'Failed to update task status.'));
    } finally {
      setTogglingTaskId(null);
    }
  }

  return (
    <div className="space-y-6">
      <Header
        title="Projects"
        subtitle="Organize initiatives, monitor progress bars, and inspect tasks by project."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void fetchProjects()}
              disabled={isLoadingProjects}
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoadingProjects ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
            <Button size="sm" onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New project</span>
            </Button>
          </>
        }
      />

      {projectsError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{projectsError}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => void fetchProjects()}>
            Retry
          </Button>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-xs font-semibold text-emerald-700 underline hover:text-emerald-900 dark:text-emerald-300 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {visibleProjects.length} project{visibleProjects.length === 1 ? '' : 's'} shown
        </p>
        <label className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-indigo-600 cursor-pointer"
          />
          <span>Show archived projects</span>
        </label>
      </div>

      {isLoadingProjects ? (
        <div aria-busy="true" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : visibleProjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300">
            <FolderKanban className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            No projects yet
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Create a project to group related tasks, set deadlines, and track completion progress.
          </p>
          <div className="mt-5">
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create first project</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleProjects.map((project) => {
            const isSelected = selectedProjectId === project.id;
            const progress = Math.min(100, Math.max(0, Math.round(project.progressPercentage)));

            return (
              <div
                key={project.id}
                className={[
                  'flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-2xs transition-all dark:bg-slate-900',
                  isSelected
                    ? 'border-indigo-600 ring-1 ring-indigo-600 dark:border-indigo-400 dark:ring-indigo-400'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700',
                ].join(' ')}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void loadProjectTasks(project.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer group"
                    >
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full"
                        style={{ backgroundColor: project.color || '#6366f1' }}
                        aria-hidden="true"
                      />
                      <span className="truncate text-base font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                        {project.name}
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(project)}
                        aria-label={`Edit project ${project.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(project)}
                        aria-label={`Delete project ${project.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {project.archived && (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <Archive className="h-3 w-3" aria-hidden="true" />
                      Archived
                    </span>
                  )}

                  <p className="mt-2 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">
                    {project.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-5 space-y-3">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600 dark:text-slate-300">
                        Progress ({project.completedTasks}/{project.totalTasks} tasks)
                      </span>
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                        {progress}%
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-valuenow={progress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${project.name} progress`}
                      className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${progress}%`,
                          backgroundColor: project.color || '#6366f1',
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      {project.deadline ? formatDisplayDate(project.deadline) : 'No deadline'}
                    </span>

                    <Button
                      variant={isSelected ? 'primary' : 'ghost'}
                      size="sm"
                      onClick={() => void loadProjectTasks(project.id)}
                    >
                      {isSelected ? 'Viewing tasks' : 'View tasks'}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Project Tasks Panel */}
      {selectedProject && (
        <section
          aria-labelledby="selected-project-tasks-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <span
                className="h-4 w-4 rounded-full"
                style={{ backgroundColor: selectedProject.color || '#6366f1' }}
                aria-hidden="true"
              />
              <div>
                <h2
                  id="selected-project-tasks-heading"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  Tasks in {selectedProject.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {projectTasks.length} task{projectTasks.length === 1 ? '' : 's'} loaded from workspace
                </p>
              </div>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedProjectId(null);
                setProjectTasks([]);
              }}
            >
              Close panel
            </Button>
          </div>

          {tasksError && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <span>{tasksError}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void loadProjectTasks(selectedProject.id)}
              >
                Retry
              </Button>
            </div>
          )}

          {isLoadingTasks ? (
            <div aria-busy="true" className="space-y-2.5">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
                />
              ))}
            </div>
          ) : projectTasks.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No tasks are currently assigned to this project.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {projectTasks.map((task) => {
                const isCompleted = task.status === 'COMPLETED';
                const isBusy = togglingTaskId === task.id;
                return (
                  <li
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleTask(task)}
                        aria-label={`Toggle task ${task.title}`}
                        className="shrink-0 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={[
                            'truncate text-sm font-medium',
                            isCompleted
                              ? 'text-slate-400 line-through dark:text-slate-500'
                              : 'text-slate-900 dark:text-white',
                          ].join(' ')}
                        >
                          {task.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Status: {task.status.replace('_', ' ')}
                          {task.dueDate ? ` • Due ${formatDisplayDate(task.dueDate)}` : ''}
                        </p>
                      </div>
                    </div>

                    <span
                      className={[
                        'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                        PRIORITY_BADGE_CLASSES[task.priority],
                      ].join(' ')}
                    >
                      {task.priority}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Create / Edit Project Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          if (!isSubmitting) setIsModalOpen(false);
        }}
        title={editingProject ? 'Edit project' : 'Create project'}
        description="Configure project details, color accent, and optional target deadline."
      >
        <form onSubmit={(e) => void handleSaveProject(e)} noValidate className="space-y-4">
          {formErrors.form && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {formErrors.form}
            </div>
          )}

          <Input
            label="Project name"
            name="name"
            required
            placeholder="e.g. Q4 Product Launch"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (formErrors.name) setFormErrors((prev) => ({ ...prev, name: undefined }));
            }}
            error={formErrors.name}
          />

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={descriptionId}
              className="text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Description
            </label>
            <textarea
              id={descriptionId}
              rows={3}
              maxLength={1000}
              placeholder="Optional summary of project scope and goals..."
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                if (formErrors.description) {
                  setFormErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            {formErrors.description && (
              <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {formErrors.description}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                Color
              </span>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    aria-label={`Select color ${preset}`}
                    onClick={() => {
                      setColor(preset);
                      if (formErrors.color) setFormErrors((prev) => ({ ...prev, color: undefined }));
                    }}
                    className={[
                      'h-7 w-7 rounded-full border-2 transition-transform cursor-pointer',
                      color.toLowerCase() === preset.toLowerCase()
                        ? 'scale-110 border-slate-900 dark:border-white'
                        : 'border-transparent',
                    ].join(' ')}
                    style={{ backgroundColor: preset }}
                  />
                ))}
                <input
                  type="text"
                  aria-label="Project hex color"
                  value={color}
                  onChange={(event) => {
                    setColor(event.target.value);
                    if (formErrors.color) setFormErrors((prev) => ({ ...prev, color: undefined }));
                  }}
                  className="ml-1 w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              {formErrors.color && (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {formErrors.color}
                </p>
              )}
            </div>

            <Input
              label="Target deadline"
              name="deadline"
              type="date"
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
            />
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <input
              id={archivedId}
              type="checkbox"
              checked={archived}
              onChange={(event) => setArchived(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-indigo-600 cursor-pointer"
            />
            <label
              htmlFor={archivedId}
              className="text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Archive this project
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              variant="secondary"
              onClick={() => setIsModalOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? 'Saving...'
                : editingProject
                  ? 'Save changes'
                  : 'Create project'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Project Confirmation */}
      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete project?"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}"? Tasks in this project will remain in your workspace without a project assignment.`
            : ''
        }
        confirmLabel="Delete project"
        isLoading={isDeleting}
      />
    </div>
  );
}
