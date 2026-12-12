import type { AnalyticsResponse } from '../types/api';
import { apiClient } from './apiClient';

export const analyticsService = {
  async getWeekly(): Promise<AnalyticsResponse> {
    const response = await apiClient.get<AnalyticsResponse>('/analytics/weekly');
    return response.data;
  },

  async getMonthly(): Promise<AnalyticsResponse> {
    const response = await apiClient.get<AnalyticsResponse>('/analytics/monthly');
    return response.data;
  },
};
