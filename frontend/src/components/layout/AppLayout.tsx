import { useCallback, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useTasks } from '../../hooks/useTasks';
import type { TaskRequest } from '../../types/api';
import { Modal } from '../common/Modal';
import { TaskForm } from '../tasks/TaskForm';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

export function AppLayout() {
  const { createTask } = useTasks();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isQuickCreateOpen, setIsQuickCreateOpen] = useState(false);

  const closeSidebar = useCallback(() => {
    setIsSidebarOpen(false);
  }, []);

  useEffect(() => {
    if (!isSidebarOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSidebarOpen]);

  async function handleQuickCreate(data: TaskRequest) {
    await createTask(data);
    setIsQuickCreateOpen(false);
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar isOpen={isSidebarOpen} onClose={closeSidebar} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar
          onOpenSidebar={() => setIsSidebarOpen(true)}
          onQuickCreateTask={() => setIsQuickCreateOpen(true)}
        />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>

      <Modal
        isOpen={isQuickCreateOpen}
        onClose={() => setIsQuickCreateOpen(false)}
        title="Create New Task"
        description="Add a task with priority, category, and due date."
      >
        <TaskForm
          onSubmit={handleQuickCreate}
          onCancel={() => setIsQuickCreateOpen(false)}
        />
      </Modal>
    </div>
  );
}
