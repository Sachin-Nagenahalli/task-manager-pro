import type {
  ApiUser,
  MessageResponse,
  PasswordChangeRequest,
  PreferencesRequest,
  PreferencesResponse,
  ProfileUpdateRequest,
} from '../types/api';
import { apiClient } from './apiClient';

export const settingsService = {
  async getProfile(): Promise<ApiUser> {
    const response = await apiClient.get<ApiUser>('/settings/profile');
    return response.data;
  },

  async updateProfile(payload: ProfileUpdateRequest): Promise<ApiUser> {
    const response = await apiClient.put<ApiUser>('/settings/profile', payload);
    return response.data;
  },

  async changePassword(payload: PasswordChangeRequest): Promise<MessageResponse> {
    const response = await apiClient.put<MessageResponse>('/settings/password', payload);
    return response.data;
  },

  async getPreferences(): Promise<PreferencesResponse> {
    const response = await apiClient.get<PreferencesResponse>('/settings/preferences');
    return response.data;
  },

  async updatePreferences(payload: PreferencesRequest): Promise<PreferencesResponse> {
    const response = await apiClient.put<PreferencesResponse>('/settings/preferences', payload);
    return response.data;
  },
};
