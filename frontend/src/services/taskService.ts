import type {
  BulkTaskUpdateRequest,
  PageResponse,
  TaskQueryParams,
  TaskRequest,
  TaskResponse,
  TaskStatus,
} from '../types/api';
import { apiClient } from './apiClient';

export const taskService = {
  async getTasks(params: TaskQueryParams = {}): Promise<PageResponse<TaskResponse>> {
    const response = await apiClient.get<PageResponse<TaskResponse>>('/tasks', { params });
    return response.data;
  },

  async getTaskById(id: number): Promise<TaskResponse> {
    const response = await apiClient.get<TaskResponse>(`/tasks/${id}`);
    return response.data;
  },

  async createTask(payload: TaskRequest): Promise<TaskResponse> {
    const response = await apiClient.post<TaskResponse>('/tasks', payload);
    return response.data;
  },

  async updateTask(id: number, payload: TaskRequest): Promise<TaskResponse> {
    const response = await apiClient.put<TaskResponse>(`/tasks/${id}`, payload);
    return response.data;
  },

  async toggleTask(id: number): Promise<TaskResponse> {
    const response = await apiClient.patch<TaskResponse>(`/tasks/${id}/toggle`);
    return response.data;
  },

  async updateTaskStatus(
    id: number,
    status: TaskStatus,
    position?: number,
  ): Promise<TaskResponse> {
    const response = await apiClient.patch<TaskResponse>(`/tasks/${id}/status`, {
      status,
      position,
    });
    return response.data;
  },

  async bulkUpdate(payload: BulkTaskUpdateRequest): Promise<TaskResponse[]> {
    const response = await apiClient.patch<TaskResponse[]>('/tasks/bulk', payload);
    return response.data;
  },

  async deleteTask(id: number): Promise<void> {
    await apiClient.delete(`/tasks/${id}`);
  },
};
