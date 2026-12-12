import type { NotificationResponse } from '../types/api';
import { apiClient } from './apiClient';

export const notificationService = {
  async getNotifications(): Promise<NotificationResponse[]> {
    const response = await apiClient.get<NotificationResponse[]>('/notifications');
    return response.data;
  },

  async markAsRead(id: number): Promise<NotificationResponse> {
    const response = await apiClient.patch<NotificationResponse>(`/notifications/${id}/read`);
    return response.data;
  },

  async markAllAsRead(): Promise<void> {
    await apiClient.patch('/notifications/read-all');
  },

  async deleteNotification(id: number): Promise<void> {
    await apiClient.delete(`/notifications/${id}`);
  },
};
