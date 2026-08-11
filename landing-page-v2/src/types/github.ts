export interface GitHubConnectionStatus {
  connected: boolean;
  account_login?: string | null;
  token_type?: string | null;
  scopes?: string[];
  is_expired?: boolean;
  connected_at?: string | null;
}

export interface PublicationResult {
  status: string;
  remediation_id: string;
  repository: string;
  branch: string;
  commit_sha: string;
  pull_request_url: string;
  pull_request_number?: number | null;
  published_at: string;
}

export type PublicationState =
  | 'IDLE'
  | 'PUBLISHING'
  | 'PUBLISHED'
  | 'PUBLISH_FAILED';
