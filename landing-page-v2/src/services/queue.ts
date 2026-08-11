import { api } from './api';
import type { CreateQueueRequest, QueueResponse } from '../types/queue';

/**
 * Service layer for the multi-finding remediation queue API.
 *
 * Uses the existing Axios instance from api.ts.
 * Does NOT introduce a second HTTP client.
 */
export class QueueService {
  /**
   * Creates a new multi-finding remediation queue and optionally starts execution.
   * POST /api/v1/queues
   */
  static async createQueue(request: CreateQueueRequest): Promise<QueueResponse> {
    const response = await api.post<QueueResponse>('/api/v1/queues', request);
    return response.data;
  }

  /**
   * Fetches the current status of a remediation queue.
   * GET /api/v1/queues/{queueId}
   */
  static async getQueueStatus(queueId: string): Promise<QueueResponse> {
    const response = await api.get<QueueResponse>(`/api/v1/queues/${queueId}`);
    return response.data;
  }
}
