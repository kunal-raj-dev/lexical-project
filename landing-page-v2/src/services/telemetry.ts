import { api, API_BASE_URL } from './api';
import type { RunWorkflowRequest } from './api';
import type { RemediationEvent, TelemetryStage } from '../types/telemetry';
import type { RemediationReport } from '../types/report';

export interface AsyncWorkflowResponse {
  workflow_id: string;
  status: string;
  events_url: string;
  status_url: string;
}

export class TelemetryService {
  /**
   * Initiates an asynchronous remediation run that emits real-time SSE events.
   */
  static async startWorkflow(request: RunWorkflowRequest): Promise<AsyncWorkflowResponse> {
    const payload = {
      ...request,
      async_mode: true,
    };
    const response = await api.post<AsyncWorkflowResponse>('/api/v1/remediations/workflow', payload);
    return response.data;
  }

  /**
   * Fetches the current job status and full completed report summary if finished.
   */
  static async getJob(workflowId: string): Promise<{
    workflow_id: string;
    status: string;
    current_stage: TelemetryStage;
    stage_index: number;
    total_stages: number;
    final_status?: string;
    failure_stage?: string;
    error_code?: string;
    error_message?: string;
    report_summary?: RemediationReport;
  }> {
    const response = await api.get(`/api/v1/remediations/${workflowId}`);
    return response.data;
  }

  /**
   * Subscribes to the live SSE stream for a workflow.
   * Returns an unsubscribe function to close the EventSource.
   */
  static subscribeToEvents(
    workflowId: string,
    onEvent: (event: RemediationEvent) => void,
    onError: (err: any) => void
  ): () => void {
    const sseUrl = `${API_BASE_URL}/api/v1/remediations/${workflowId}/events`;

    const eventSource = new EventSource(sseUrl, { withCredentials: true });

    const handleMessage = (e: MessageEvent) => {
      try {
        const data: RemediationEvent = JSON.parse(e.data);
        onEvent(data);
      } catch (err) {
        console.warn('Failed to parse SSE payload:', e.data, err);
      }
    };

    // Listen for named event types
    const eventTypes = [
      'WORKFLOW_QUEUED',
      'WORKFLOW_STARTED',
      'STAGE_STARTED',
      'STAGE_PROGRESS',
      'STAGE_COMPLETED',
      'STAGE_FAILED',
      'WORKFLOW_COMPLETED',
      'WORKFLOW_FAILED',
    ];

    eventTypes.forEach((type) => {
      eventSource.addEventListener(type, handleMessage);
    });

    // Fallback standard message listener
    eventSource.onmessage = handleMessage;

    eventSource.onerror = (err) => {
      onError(err);
    };

    return () => {
      eventSource.close();
    };
  }
}
