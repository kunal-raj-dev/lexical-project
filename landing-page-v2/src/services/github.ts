import axios from 'axios';
import type { GitHubConnectionStatus, PublicationResult } from '../types/github';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const githubApi = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // Crucial for session cookies
  headers: {
    'Content-Type': 'application/json',
  },
});

export const GitHubService = {
  getStatus: async (): Promise<GitHubConnectionStatus> => {
    const response = await githubApi.get<GitHubConnectionStatus>('/api/v1/github/status');
    return response.data;
  },

  startAuthorization: (customRedirect?: string): void => {
    const params = new URLSearchParams();
    if (customRedirect) {
      params.append('redirect_url', customRedirect);
    }
    const queryString = params.toString() ? `?${params.toString()}` : '';
    window.location.href = `${API_BASE_URL}/api/v1/github/authorize${queryString}`;
  },

  disconnect: async (): Promise<boolean> => {
    const response = await githubApi.post<{ connected: boolean; disconnected: boolean }>('/api/v1/github/disconnect');
    return response.data.disconnected;
  },

  publishRemediation: async (remediationId: string): Promise<PublicationResult> => {
    const response = await githubApi.post<PublicationResult>(
      `/api/v1/github/remediations/${encodeURIComponent(remediationId)}/publish`,
      {}
    );
    return response.data;
  },

  publishBatchRemediation: async (queueId: string): Promise<PublicationResult> => {
    const response = await githubApi.post<PublicationResult>(
      `/api/v1/github/queues/${encodeURIComponent(queueId)}/publish`,
      {}
    );
    return response.data;
  },
};
