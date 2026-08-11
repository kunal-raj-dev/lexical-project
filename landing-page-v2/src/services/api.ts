import axios from 'axios';
import type { RemediationReport } from '../types/report';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export default api;

export interface RunWorkflowRequest {
  finding: {
    source: string;
    category: string;
    rule_id: string;
    title: string;
    description: string;
    severity: string;
    selectors: string[];
  };
  repository_url: string;
  commit_sha: string;
}

export const RemediationService = {
  runWorkflow: async (request: RunWorkflowRequest): Promise<RemediationReport> => {
    const response = await api.post<RemediationReport>('/api/v1/remediations/workflow', request);
    return response.data;
  },
};
