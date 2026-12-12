import type {
  HabitLogRequest,
  HabitLogResponse,
  HabitRequest,
  HabitResponse,
} from '../types/api';
import { apiClient } from './apiClient';

export const habitService = {
  async getHabits(): Promise<HabitResponse[]> {
    const response = await apiClient.get<HabitResponse[]>('/habits');
    return response.data;
  },

  async createHabit(payload: HabitRequest): Promise<HabitResponse> {
    const response = await apiClient.post<HabitResponse>('/habits', payload);
    return response.data;
  },

  async updateHabit(id: number, payload: HabitRequest): Promise<HabitResponse> {
    const response = await apiClient.put<HabitResponse>(`/habits/${id}`, payload);
    return response.data;
  },

  async deleteHabit(id: number): Promise<void> {
    await apiClient.delete(`/habits/${id}`);
  },

  async logHabit(id: number, payload: HabitLogRequest = {}): Promise<HabitResponse> {
    const response = await apiClient.post<HabitResponse>(`/habits/${id}/logs`, payload);
    return response.data;
  },

  async getHabitLogs(id: number): Promise<HabitLogResponse[]> {
    const response = await apiClient.get<HabitLogResponse[]>(`/habits/${id}/logs`);
    return response.data;
  },
};
