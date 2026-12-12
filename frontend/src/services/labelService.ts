import type { LabelRequest, LabelResponse } from '../types/api';
import { apiClient } from './apiClient';

export const labelService = {
  async getLabels(): Promise<LabelResponse[]> {
    const response = await apiClient.get<LabelResponse[]>('/labels');
    return response.data;
  },

  async createLabel(payload: LabelRequest): Promise<LabelResponse> {
    const response = await apiClient.post<LabelResponse>('/labels', payload);
    return response.data;
  },

  async updateLabel(id: number, payload: LabelRequest): Promise<LabelResponse> {
    const response = await apiClient.put<LabelResponse>(`/labels/${id}`, payload);
    return response.data;
  },

  async deleteLabel(id: number): Promise<void> {
    await apiClient.delete(`/labels/${id}`);
  },
};
