import type { DashboardSummaryResponse, ProductivityPoint } from '../types/api';
import { apiClient } from './apiClient';

export const dashboardService = {
  async getSummary(): Promise<DashboardSummaryResponse> {
    const response = await apiClient.get<DashboardSummaryResponse>('/dashboard/summary');
    return response.data;
  },

  async getProductivity(): Promise<ProductivityPoint[]> {
    const response = await apiClient.get<ProductivityPoint[]>('/dashboard/productivity');
    return response.data;
  },
};
