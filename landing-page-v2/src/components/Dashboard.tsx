import React, { useState, useEffect, useRef, useCallback } from 'react';
import { RemediationForm } from './RemediationForm';
import { ReportViewer } from './ReportViewer';
import { GitHubConnectCard } from './GitHubConnectCard';
import { TelemetryTerminal } from './TelemetryTerminal';
import { FindingQueue } from './FindingQueue';
import { FindingResultCard } from './FindingResultCard';
import { BatchReportViewer } from './BatchReportViewer';
import { GitHubService } from '../services/github';
import { TelemetryService } from '../services/telemetry';
import { QueueService } from '../services/queue';
import type { RunWorkflowRequest } from '../services/api';
import type { RemediationReport } from '../types/report';
import type { GitHubConnectionStatus } from '../types/github';
import type { RemediationEvent, TelemetryStage } from '../types/telemetry';
import type {
  CanonicalFinding,
  QueueResponse,
  RemediationBatchReport,
  QueueFindingInput,
  BatchWorkflowState,
} from '../types/queue';
import { FindingStatus, QueueStatus } from '../types/queue';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Play,
  Layers,
  ArrowLeft,
} from 'lucide-react';

// ──────────────────────────────────────────────────────
// Constants
// ──────────────────────────────────────────────────────

const QUEUE_POLL_INTERVAL_MS = 3000;
const MAX_BACKOFF_MS = 30000;

// ──────────────────────────────────────────────────────
// Helper: compute batch progress from backend state
// ──────────────────────────────────────────────────────

function computeBatchProgress(findings: CanonicalFinding[]) {
  let verified = 0;
  let failed = 0;
  let blocked = 0;
  let skipped = 0;
  let running = 0;
  let queued = 0;

  for (const f of findings) {
    switch (f.status) {
      case FindingStatus.VERIFIED:
        verified++;
        break;
      case FindingStatus.NOT_VERIFIED:
        failed++;
        break;
      case FindingStatus.BLOCKED:
        blocked++;
        break;
      case FindingStatus.SKIPPED:
        skipped++;
        break;
      case FindingStatus.RUNNING:
        running++;
        break;
      case FindingStatus.QUEUED:
      case FindingStatus.DISCOVERED:
        queued++;
        break;
    }
  }

  const total = findings.length;
  const processed = verified + failed + blocked + skipped;
  const percentage = total > 0 ? Math.round((processed / total) * 100) : 0;

  return { verified, failed, blocked, skipped, running, queued, total, processed, percentage };
}

// ──────────────────────────────────────────────────────
// Dashboard Component
// ──────────────────────────────────────────────────────

export const Dashboard: React.FC = () => {
  // ── Single-finding state (preserved from Phase 15/16) ──
  const [report, setReport] = useState<RemediationReport | null>(null);
  const [isRemediating, setIsRemediating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [telemetryEvents, setTelemetryEvents] = useState<RemediationEvent[]>([]);
  const [currentStage, setCurrentStage] = useState<TelemetryStage>('INITIALIZING');
  const [stageIndex, setStageIndex] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isFailed, setIsFailed] = useState(false);
  const [finalStatus, setFinalStatus] = useState<string | null>(null);

  const [githubStatus, setGithubStatus] = useState<GitHubConnectionStatus | null>(null);
  const [isGitHubLoading, setIsGitHubLoading] = useState(true);
  const [githubNotice, setGithubNotice] = useState<string | null>(null);

  const unsubscribeRef = useRef<(() => void) | null>(null);

  // ── Batch-mode state ──
  const [batchMode, setBatchMode] = useState(false);
  const [batchState, setBatchState] = useState<BatchWorkflowState>('IDLE');
  const [queueId, setQueueId] = useState<string | null>(null);
  const [queueFindings, setQueueFindings] = useState<CanonicalFinding[]>([]);
  const [batchReport, setBatchReport] = useState<RemediationBatchReport | null>(null);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [selectedFinding, setSelectedFinding] = useState<CanonicalFinding | null>(null);
  const [selectedFindingReport, setSelectedFindingReport] = useState<RemediationReport | null>(null);

  // Batch telemetry: tracking the RUNNING finding's SSE
  const [batchTelemetryEvents, setBatchTelemetryEvents] = useState<RemediationEvent[]>([]);
  const [batchCurrentStage, setBatchCurrentStage] = useState<TelemetryStage>('INITIALIZING');
  const [batchStageIndex, setBatchStageIndex] = useState(0);
  const [batchTelemetryCompleted, setBatchTelemetryCompleted] = useState(false);
  const [batchTelemetryFailed, setBatchTelemetryFailed] = useState(false);
  const [batchTelemetryFinalStatus, setBatchTelemetryFinalStatus] = useState<string | null>(null);
  const batchUnsubRef = useRef<(() => void) | null>(null);
  const activeWorkflowIdRef = useRef<string | null>(null);

  // Polling refs
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const consecutiveErrorsRef = useRef(0);

  // ── Batch form state ──
  const [batchRepoUrl, setBatchRepoUrl] = useState('');
  const [batchCommitSha, setBatchCommitSha] = useState('main');
  const [batchFindingsInput, setBatchFindingsInput] = useState('');

  // ──────────────────────────────────────────────────────
  // Cleanup on unmount
  // ──────────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      if (unsubscribeRef.current) unsubscribeRef.current();
      if (batchUnsubRef.current) batchUnsubRef.current();
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    };
  }, []);

  // ──────────────────────────────────────────────────────
  // GitHub OAuth + status
  // ──────────────────────────────────────────────────────

  useEffect(() => {
    const fetchGitHubStatus = async () => {
      setIsGitHubLoading(true);
      try {
        const status = await GitHubService.getStatus();
        setGithubStatus(status);
      } catch (err) {
        console.warn('Could not retrieve GitHub connection status:', err);
        setGithubStatus({ connected: false });
      } finally {
        setIsGitHubLoading(false);
      }
    };

    const urlParams = new URLSearchParams(window.location.search);
    const githubParam = urlParams.get('github');

    if (githubParam === 'connected') {
      setGithubNotice('GitHub account connected successfully! You can now publish verified fixes.');
      urlParams.delete('github');
      const newQuery = urlParams.toString() ? `?${urlParams.toString()}` : '';
      window.history.replaceState({}, '', `${window.location.pathname}${newQuery}`);
    } else if (githubParam === 'denied') {
      setError('GitHub authorization was canceled or denied.');
      urlParams.delete('github');
      urlParams.delete('error');
      const newQuery = urlParams.toString() ? `?${urlParams.toString()}` : '';
      window.history.replaceState({}, '', `${window.location.pathname}${newQuery}`);
    }

    fetchGitHubStatus();
  }, []);

  // ──────────────────────────────────────────────────────
  // Single-finding workflow (preserved exactly)
  // ──────────────────────────────────────────────────────

  const handleStartRemediation = async (request: RunWorkflowRequest) => {
    setIsRemediating(true);
    setError(null);
    setReport(null);
    setTelemetryEvents([]);
    setCurrentStage('INITIALIZING');
    setStageIndex(0);
    setIsCompleted(false);
    setIsFailed(false);
    setFinalStatus(null);

    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }

    try {
      const asyncJob = await TelemetryService.startWorkflow(request);
      const wid = asyncJob.workflow_id;

      const unsubscribe = TelemetryService.subscribeToEvents(
        wid,
        async (evt: RemediationEvent) => {
          setTelemetryEvents((prev) => [...prev, evt]);
          setCurrentStage(evt.stage);
          setStageIndex(evt.stage_index);

          if (evt.event_type === 'WORKFLOW_COMPLETED') {
            setIsCompleted(true);
            setIsRemediating(false);
            setFinalStatus(evt.final_status || 'COMPLETED');

            try {
              const jobDetails = await TelemetryService.getJob(wid);
              if (jobDetails.report_summary) {
                setReport(jobDetails.report_summary);
              }
            } catch (fetchErr) {
              console.error('Failed to fetch full report summary:', fetchErr);
            }
          } else if (evt.event_type === 'WORKFLOW_FAILED') {
            setIsFailed(true);
            setIsRemediating(false);
            setError(evt.message || 'Remediation workflow failed.');
          }
        },
        (sseErr) => {
          console.warn('SSE connection notice:', sseErr);
        }
      );

      unsubscribeRef.current = unsubscribe;
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } }; message?: string };
      console.error('Failed to start async remediation:', err);
      setIsRemediating(false);
      setIsFailed(true);
      setError(
        axiosErr.response?.data?.detail ||
          axiosErr.message ||
          "We couldn't start the remediation workflow. Check that the AccessiFix backend is running."
      );
    }
  };

  // ──────────────────────────────────────────────────────
  // Batch: Subscribe to a running finding's telemetry
  // ──────────────────────────────────────────────────────

  const subscribeToBatchFindingTelemetry = useCallback(
    (workflowId: string) => {
      // Close previous subscription
      if (batchUnsubRef.current) {
        batchUnsubRef.current();
        batchUnsubRef.current = null;
      }

      activeWorkflowIdRef.current = workflowId;
      setBatchTelemetryEvents([]);
      setBatchCurrentStage('INITIALIZING');
      setBatchStageIndex(0);
      setBatchTelemetryCompleted(false);
      setBatchTelemetryFailed(false);
      setBatchTelemetryFinalStatus(null);

      const unsub = TelemetryService.subscribeToEvents(
        workflowId,
        (evt: RemediationEvent) => {
          // Guard: only process events for the active workflow
          if (evt.workflow_id !== activeWorkflowIdRef.current) return;

          setBatchTelemetryEvents((prev) => [...prev, evt]);
          setBatchCurrentStage(evt.stage);
          setBatchStageIndex(evt.stage_index);

          if (evt.event_type === 'WORKFLOW_COMPLETED') {
            setBatchTelemetryCompleted(true);
            setBatchTelemetryFinalStatus(evt.final_status || 'COMPLETED');
          } else if (evt.event_type === 'WORKFLOW_FAILED') {
            setBatchTelemetryFailed(true);
          }
        },
        (sseErr) => {
          console.warn('Batch finding SSE notice:', sseErr);
        }
      );

      batchUnsubRef.current = unsub;
    },
    []
  );

  // ──────────────────────────────────────────────────────
  // Batch: Queue polling
  // ──────────────────────────────────────────────────────

  const pollQueueStatus = useCallback(
    async (currentQueueId: string) => {
      try {
        const response: QueueResponse = await QueueService.getQueueStatus(currentQueueId);
        consecutiveErrorsRef.current = 0;

        // Update findings from the queue response
        if (response.batch_report?.findings) {
          setQueueFindings(response.batch_report.findings);
        }

        // Detect currently RUNNING finding and subscribe to its SSE telemetry
        if (response.batch_report?.findings) {
          const runningFinding = response.batch_report.findings.find(
            (f) => f.status === FindingStatus.RUNNING
          );

          if (
            runningFinding?.remediation_workflow_id &&
            runningFinding.remediation_workflow_id !== activeWorkflowIdRef.current
          ) {
            subscribeToBatchFindingTelemetry(runningFinding.remediation_workflow_id);
          }
        }

        // Terminal state check
        const status = response.status as QueueStatus;
        if (
          status === QueueStatus.COMPLETED ||
          status === QueueStatus.FAILED ||
          status === QueueStatus.CANCELLED
        ) {
          // Queue is done — store batch report and stop polling
          if (response.batch_report) {
            setBatchReport(response.batch_report);
            if (response.batch_report.findings) {
              setQueueFindings(response.batch_report.findings);
            }
          }

          if (batchUnsubRef.current) {
            batchUnsubRef.current();
            batchUnsubRef.current = null;
          }
          activeWorkflowIdRef.current = null;

          if (status === QueueStatus.COMPLETED) {
            setBatchState('COMPLETED');
          } else if (status === QueueStatus.CANCELLED) {
            setBatchState('CANCELLED');
          } else {
            setBatchState('FAILED');
            setBatchError('Batch execution failed. Check backend logs for details.');
          }

          return; // Stop polling
        }

        // Continue polling at normal interval
        pollTimerRef.current = setTimeout(
          () => pollQueueStatus(currentQueueId),
          QUEUE_POLL_INTERVAL_MS
        );
      } catch (err: unknown) {
        consecutiveErrorsRef.current++;
        const axiosErr = err as { response?: { status?: number; data?: { detail?: string } }; message?: string };

        if (axiosErr.response?.status === 404) {
          setBatchState('FAILED');
          setBatchError('Remediation batch not found.');
          return;
        }

        // Bounded exponential backoff on network errors
        const backoff = Math.min(
          QUEUE_POLL_INTERVAL_MS * Math.pow(2, consecutiveErrorsRef.current),
          MAX_BACKOFF_MS
        );
        console.warn(
          `Queue poll error (attempt ${consecutiveErrorsRef.current}), retrying in ${backoff}ms:`,
          err
        );

        pollTimerRef.current = setTimeout(
          () => pollQueueStatus(currentQueueId),
          backoff
        );
      }
    },
    [subscribeToBatchFindingTelemetry]
  );

  // ──────────────────────────────────────────────────────
  // Batch: Start queue
  // ──────────────────────────────────────────────────────

  const handleStartBatch = async () => {
    setBatchState('CREATING');
    setBatchError(null);
    setBatchReport(null);
    setQueueFindings([]);
    setSelectedFinding(null);
    setSelectedFindingReport(null);
    setBatchTelemetryEvents([]);
    consecutiveErrorsRef.current = 0;

    if (batchUnsubRef.current) {
      batchUnsubRef.current();
      batchUnsubRef.current = null;
    }
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    activeWorkflowIdRef.current = null;

    // Parse findings input JSON
    let parsedFindings: QueueFindingInput[];
    try {
      parsedFindings = JSON.parse(batchFindingsInput);
      if (!Array.isArray(parsedFindings) || parsedFindings.length === 0) {
        throw new Error('Findings must be a non-empty JSON array.');
      }
    } catch (parseErr: unknown) {
      const message = parseErr instanceof Error ? parseErr.message : 'Invalid JSON';
      setBatchState('FAILED');
      setBatchError(`Invalid findings JSON: ${message}`);
      return;
    }

    try {
      const response = await QueueService.createQueue({
        repository_url: batchRepoUrl,
        base_commit_sha: batchCommitSha,
        findings: parsedFindings,
        async_mode: true,
        max_retries_per_finding: 1,
      });

      setQueueId(response.queue_id);
      setBatchState('RUNNING');

      // Initialize findings from response if available
      if (response.batch_report?.findings) {
        setQueueFindings(response.batch_report.findings);
      }

      // Start polling
      pollTimerRef.current = setTimeout(
        () => pollQueueStatus(response.queue_id),
        QUEUE_POLL_INTERVAL_MS
      );
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } }; message?: string };
      console.error('Failed to create batch queue:', err);
      setBatchState('FAILED');
      setBatchError(
        axiosErr.response?.data?.detail ||
          axiosErr.message ||
          'Failed to create remediation batch. Please check your inputs and try again.'
      );
    }
  };

  // ──────────────────────────────────────────────────────
  // Batch: Finding selection handler
  // ──────────────────────────────────────────────────────

  const handleSelectFinding = useCallback(
    (finding: CanonicalFinding) => {
      setSelectedFinding(finding);

      // Look up per-finding report from batch report if available
      if (batchReport?.reports && batchReport.reports[finding.finding_id]) {
        setSelectedFindingReport(batchReport.reports[finding.finding_id]);
      } else {
        setSelectedFindingReport(null);
      }
    },
    [batchReport]
  );

  // ──────────────────────────────────────────────────────
  // Batch progress computation (from backend state)
  // ──────────────────────────────────────────────────────

  const batchProgress = computeBatchProgress(queueFindings);
  const isQueueActive = batchState === 'RUNNING' || batchState === 'CREATING' || batchState === 'QUEUED';
  const isQueueTerminal = batchState === 'COMPLETED' || batchState === 'FAILED' || batchState === 'CANCELLED';

  // Determine the currently running finding for the header
  const runningFinding = queueFindings.find((f) => f.status === FindingStatus.RUNNING);

  // ──────────────────────────────────────────────────────
  // Render
  // ──────────────────────────────────────────────────────

  return (
    <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
      {/* ── Page Header ── */}
      <div className="mb-10 border-b border-border-subtle pb-6">
        <h1 className="text-3xl font-heading font-medium tracking-tight text-white">
          AccessiFix Developer Sandbox
        </h1>
        <p className="mt-2 text-text-muted text-lg">
          Turn accessibility findings into verified source-code fixes with real-time telemetry.
        </p>
      </div>

      {/* ── GitHub OAuth Notification ── */}
      {githubNotice && (
        <div className="bg-accent-green/10 border border-accent-green/30 p-4 mb-6 rounded-2xl flex items-center justify-between gap-3 text-sm text-green-200">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-accent-green flex-shrink-0" />
            <span>{githubNotice}</span>
          </div>
          <button
            onClick={() => setGithubNotice(null)}
            className="text-xs font-mono text-text-muted hover:text-white px-2 py-1"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ── GitHub Connection ── */}
      <GitHubConnectCard
        status={githubStatus}
        isLoading={isGitHubLoading}
        onStatusChange={(updated) => setGithubStatus(updated)}
      />

      {/* ── Mode Tabs ── */}
      <div className="flex items-center gap-1 mb-8 bg-bg-darker/50 p-1 rounded-xl border border-border-subtle w-fit">
        <button
          onClick={() => setBatchMode(false)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            !batchMode
              ? 'bg-accent-blue/15 text-accent-blue border border-accent-blue/30'
              : 'text-text-muted hover:text-white'
          }`}
          aria-pressed={!batchMode}
        >
          Single Finding
        </button>
        <button
          onClick={() => setBatchMode(true)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
            batchMode
              ? 'bg-accent-blue/15 text-accent-blue border border-accent-blue/30'
              : 'text-text-muted hover:text-white'
          }`}
          aria-pressed={batchMode}
        >
          <Layers className="w-3.5 h-3.5" aria-hidden="true" />
          Batch Remediation
        </button>
      </div>

      {/* ══════════════════════════════════════════════════ */}
      {/* SINGLE-FINDING MODE (preserved from Phase 15/16) */}
      {/* ══════════════════════════════════════════════════ */}
      {!batchMode && (
        <>
          <RemediationForm onSubmit={handleStartRemediation} isLoading={isRemediating} />

          {error && !isRemediating && (
            <div className="bg-red-900/20 border border-red-500/50 p-5 mb-8 rounded-xl shadow-lg flex items-start gap-4 backdrop-blur-md">
              <AlertTriangle className="w-6 h-6 text-red-400 mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="text-red-400 font-semibold text-lg">Remediation Halted</h3>
                <p className="text-red-200/90 text-sm mt-1">{error}</p>
              </div>
            </div>
          )}

          {(isRemediating || telemetryEvents.length > 0) && (
            <TelemetryTerminal
              currentStage={currentStage}
              stageIndex={stageIndex}
              totalStages={7}
              events={telemetryEvents}
              isCompleted={isCompleted}
              isFailed={isFailed}
              error={error}
              finalStatus={finalStatus}
            />
          )}

          {report && (
            <ReportViewer
              report={report}
              githubStatus={githubStatus}
              onConnectGitHub={() => GitHubService.startAuthorization()}
            />
          )}
        </>
      )}

      {/* ══════════════════════════════════════════════════ */}
      {/* BATCH MODE                                        */}
      {/* ══════════════════════════════════════════════════ */}
      {batchMode && (
        <>
          {/* ── Batch Form (only when IDLE) ── */}
          {batchState === 'IDLE' && (
            <div className="bg-bg-card border border-border-subtle rounded-2xl shadow-xl p-6 mb-8 backdrop-blur-md">
              <h2 className="font-heading font-medium text-white text-lg mb-4 flex items-center gap-2">
                <Layers className="w-5 h-5 text-accent-blue" aria-hidden="true" />
                Batch Remediation Input
              </h2>
              <p className="text-sm text-text-dim mb-5">
                Provide a repository, commit SHA, and a JSON array of accessibility findings.
                The queue will process each finding sequentially through the full verification pipeline.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div>
                  <label
                    htmlFor="batch-repo-url"
                    className="block text-xs font-mono text-text-muted mb-1.5"
                  >
                    Repository URL
                  </label>
                  <input
                    id="batch-repo-url"
                    type="text"
                    value={batchRepoUrl}
                    onChange={(e) => setBatchRepoUrl(e.target.value)}
                    placeholder="https://github.com/owner/repo"
                    className="glass-input w-full"
                  />
                </div>
                <div>
                  <label
                    htmlFor="batch-commit-sha"
                    className="block text-xs font-mono text-text-muted mb-1.5"
                  >
                    Commit SHA / Branch
                  </label>
                  <input
                    id="batch-commit-sha"
                    type="text"
                    value={batchCommitSha}
                    onChange={(e) => setBatchCommitSha(e.target.value)}
                    placeholder="main"
                    className="glass-input w-full"
                  />
                </div>
              </div>

              <div className="mb-5">
                <label
                  htmlFor="batch-findings-json"
                  className="block text-xs font-mono text-text-muted mb-1.5"
                >
                  Findings JSON Array
                </label>
                <textarea
                  id="batch-findings-json"
                  value={batchFindingsInput}
                  onChange={(e) => setBatchFindingsInput(e.target.value)}
                  rows={8}
                  placeholder={`[\n  {\n    "source": "axe",\n    "category": "accessibility",\n    "rule_id": "image-alt",\n    "title": "Images must have alt text",\n    "description": "Missing alternative text on img element",\n    "severity": "critical",\n    "selectors": ["img.hero"]\n  }\n]`}
                  className="glass-input w-full font-mono text-sm resize-y"
                />
              </div>

              <button
                onClick={handleStartBatch}
                disabled={!batchRepoUrl || !batchFindingsInput}
                className="btn-neon flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                Start Batch Remediation
              </button>
            </div>
          )}

          {/* ── Batch Error ── */}
          {batchError && (
            <div className="bg-red-900/20 border border-red-500/50 p-5 mb-8 rounded-xl shadow-lg flex items-start gap-4 backdrop-blur-md">
              <AlertTriangle className="w-6 h-6 text-red-400 mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="text-red-400 font-semibold text-lg">Batch Error</h3>
                <p className="text-red-200/90 text-sm mt-1">{batchError}</p>
                {isQueueTerminal && (
                  <button
                    onClick={() => {
                      setBatchState('IDLE');
                      setBatchError(null);
                      setBatchReport(null);
                      setQueueFindings([]);
                      setQueueId(null);
                      setSelectedFinding(null);
                    }}
                    className="mt-3 text-xs text-accent-blue hover:text-white flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3 h-3" /> Start New Batch
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ── Creating state ── */}
          {batchState === 'CREATING' && (
            <div className="flex items-center justify-center gap-3 py-16 text-text-muted">
              <Loader2 className="w-5 h-5 animate-spin text-accent-blue" />
              <span className="text-sm">Creating remediation batch...</span>
            </div>
          )}

          {/* ── Queue Progress Header ── */}
          {(isQueueActive || isQueueTerminal) && queueFindings.length > 0 && (
            <div className="bg-bg-card border border-border-subtle rounded-2xl shadow-xl p-5 mb-6 backdrop-blur-md">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="font-heading font-medium text-white text-lg">
                    Accessibility Remediation Batch
                  </h2>
                  <p className="text-sm text-text-muted mt-0.5">
                    {batchProgress.processed} of {batchProgress.total} findings processed
                    {queueId && (
                      <span className="ml-2 font-mono text-xs text-text-dim">
                        [{queueId.slice(0, 8)}]
                      </span>
                    )}
                  </p>
                </div>
                {isQueueTerminal && (
                  <button
                    onClick={() => {
                      setBatchState('IDLE');
                      setBatchError(null);
                      setBatchReport(null);
                      setQueueFindings([]);
                      setQueueId(null);
                      setSelectedFinding(null);
                      setSelectedFindingReport(null);
                    }}
                    className="text-xs text-accent-blue hover:text-white flex items-center gap-1 self-start sm:self-center"
                  >
                    <ArrowLeft className="w-3 h-3" /> New Batch
                  </button>
                )}
              </div>

              {/* Progress bar */}
              <div className="w-full bg-bg-darker border border-border-subtle h-3 rounded-full overflow-hidden mb-3">
                <div
                  className={`h-full transition-all duration-700 rounded-full ${
                    batchState === 'FAILED' || batchState === 'CANCELLED'
                      ? 'bg-accent-red'
                      : batchProgress.percentage === 100
                      ? 'bg-accent-green'
                      : 'bg-accent-blue'
                  }`}
                  style={{ width: `${batchProgress.percentage}%` }}
                  role="progressbar"
                  aria-valuenow={batchProgress.percentage}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Batch progress: ${batchProgress.percentage}%`}
                />
              </div>

              {/* Status counts */}
              <div
                className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono"
                aria-live="polite"
                aria-atomic="true"
              >
                {batchProgress.verified > 0 && (
                  <span className="text-accent-green flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    {batchProgress.verified} Verified
                  </span>
                )}
                {batchProgress.running > 0 && (
                  <span className="text-accent-cyan flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                    {batchProgress.running} Running
                  </span>
                )}
                {batchProgress.failed > 0 && (
                  <span className="text-accent-red">{batchProgress.failed} Failed</span>
                )}
                {batchProgress.blocked > 0 && (
                  <span className="text-amber-400">{batchProgress.blocked} Blocked</span>
                )}
                {batchProgress.skipped > 0 && (
                  <span className="text-text-dim">{batchProgress.skipped} Skipped</span>
                )}
                {batchProgress.queued > 0 && (
                  <span className="text-text-muted">{batchProgress.queued} Queued</span>
                )}
              </div>
            </div>
          )}

          {/* ── Active queue: two-column layout ── */}
          {(isQueueActive || (isQueueTerminal && !batchReport)) && queueFindings.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
              {/* Left: Finding Queue */}
              <div className="lg:col-span-5 bg-bg-card border border-border-subtle rounded-2xl shadow-lg backdrop-blur-md overflow-hidden">
                <div className="px-4 py-3 border-b border-border-subtle">
                  <h3 className="font-medium text-white text-sm">Finding Queue</h3>
                  <p className="text-[10px] font-mono text-text-muted mt-0.5">
                    {queueFindings.length} findings · Priority order from backend
                  </p>
                </div>
                <div className="max-h-[500px] overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">
                  <FindingQueue
                    findings={queueFindings}
                    selectedFindingId={selectedFinding?.finding_id || null}
                    onSelectFinding={handleSelectFinding}
                  />
                </div>
              </div>

              {/* Right: Active finding / selected finding detail */}
              <div className="lg:col-span-7 space-y-6">
                {/* Active running finding telemetry */}
                {runningFinding && (
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-xs font-mono text-accent-cyan">
                        Finding #{queueFindings.indexOf(runningFinding) + 1} of{' '}
                        {queueFindings.length}
                      </span>
                      <code className="text-sm font-mono text-white">
                        {runningFinding.rule_id}
                      </code>
                      <span className="text-xs text-text-dim capitalize">
                        {runningFinding.severity}
                      </span>
                    </div>
                    <TelemetryTerminal
                      currentStage={batchCurrentStage}
                      stageIndex={batchStageIndex}
                      totalStages={7}
                      events={batchTelemetryEvents}
                      isCompleted={batchTelemetryCompleted}
                      isFailed={batchTelemetryFailed}
                      finalStatus={batchTelemetryFinalStatus}
                    />
                  </div>
                )}

                {/* Selected finding detail (when no running finding or user picked a completed one) */}
                {!runningFinding && selectedFinding && (
                  <FindingResultCard
                    finding={selectedFinding}
                    findingIndex={queueFindings.findIndex(
                      (f) => f.finding_id === selectedFinding.finding_id
                    )}
                    totalFindings={queueFindings.length}
                    report={selectedFindingReport}
                  />
                )}

                {/* No finding selected */}
                {!runningFinding && !selectedFinding && (
                  <div className="bg-bg-card border border-border-subtle rounded-2xl p-12 text-center backdrop-blur-md">
                    <Layers className="w-10 h-10 text-text-dim mx-auto mb-3" />
                    <p className="text-text-muted text-sm">
                      {isQueueActive
                        ? 'Waiting for next finding to start...'
                        : 'Select a finding from the queue to view details.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Completed batch: BatchReportViewer ── */}
          {isQueueTerminal && batchReport && (
            <BatchReportViewer
              batchReport={batchReport}
              githubStatus={githubStatus}
              onConnectGitHub={() => GitHubService.startAuthorization()}
            />
          )}
        </>
      )}
    </div>
  );
};
