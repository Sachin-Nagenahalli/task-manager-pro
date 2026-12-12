import type { ProjectRequest, ProjectResponse } from '../types/api';
import { apiClient } from './apiClient';

export const projectService = {
  async getProjects(): Promise<ProjectResponse[]> {
    const response = await apiClient.get<ProjectResponse[]>('/projects');
    return response.data;
  },

  async getProjectById(id: number): Promise<ProjectResponse> {
    const response = await apiClient.get<ProjectResponse>(`/projects/${id}`);
    return response.data;
  },

  async createProject(payload: ProjectRequest): Promise<ProjectResponse> {
    const response = await apiClient.post<ProjectResponse>('/projects', payload);
    return response.data;
  },

  async updateProject(id: number, payload: ProjectRequest): Promise<ProjectResponse> {
    const response = await apiClient.put<ProjectResponse>(`/projects/${id}`, payload);
    return response.data;
  },

  async deleteProject(id: number): Promise<void> {
    await apiClient.delete(`/projects/${id}`);
  },
};
