import React, { useState } from 'react';
import type { RemediationBatchReport, CanonicalFinding } from '../types/queue';
import type { RemediationReport } from '../types/report';
import type { GitHubConnectionStatus, PublicationResult, PublicationState } from '../types/github';
import { BatchStatus, FindingStatus } from '../types/queue';
import { FindingResultCard } from './FindingResultCard';
import { GitHubService } from '../services/github';
import { GitHubIcon } from './GitHubIcon';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  MinusCircle,
  ChevronDown,
  ChevronRight,
  GitBranch,
  BarChart3,
  GitPullRequest,
  ExternalLink,
  Loader2,
  AlertCircle,
} from 'lucide-react';

// ──────────────────────────────────────────────────────
// Aggregate status display
// ──────────────────────────────────────────────────────

interface AggregateDisplay {
  label: string;
  description: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
  icon: React.ElementType;
}

const AGGREGATE_DISPLAY: Record<BatchStatus, AggregateDisplay> = {
  [BatchStatus.ALL_VERIFIED]: {
    label: 'All Verified',
    description: 'All accessibility fixes verified',
    textClass: 'text-accent-green',
    bgClass: 'bg-green-500/10',
    borderClass: 'border-accent-green/50',
    icon: CheckCircle2,
  },
  [BatchStatus.PARTIALLY_VERIFIED]: {
    label: 'Partially Verified',
    description: 'Some fixes verified — review remaining findings',
    textClass: 'text-amber-400',
    bgClass: 'bg-amber-500/10',
    borderClass: 'border-amber-500/50',
    icon: AlertTriangle,
  },
  [BatchStatus.NONE_VERIFIED]: {
    label: 'None Verified',
    description: 'No fixes were verified',
    textClass: 'text-accent-red',
    bgClass: 'bg-red-500/10',
    borderClass: 'border-accent-red/50',
    icon: XCircle,
  },
  [BatchStatus.FAILED]: {
    label: 'Failed',
    description: 'Batch execution failed',
    textClass: 'text-accent-red',
    bgClass: 'bg-red-500/10',
    borderClass: 'border-accent-red/50',
    icon: XCircle,
  },
  [BatchStatus.CANCELLED]: {
    label: 'Cancelled',
    description: 'Remediation batch cancelled',
    textClass: 'text-text-dim',
    bgClass: 'bg-white/5',
    borderClass: 'border-white/10',
    icon: MinusCircle,
  },
};

// ──────────────────────────────────────────────────────
// Finding row status icon helper
// ──────────────────────────────────────────────────────

function getStatusIcon(status: FindingStatus): { Icon: React.ElementType; className: string } {
  switch (status) {
    case FindingStatus.VERIFIED:
      return { Icon: CheckCircle2, className: 'text-accent-green' };
    case FindingStatus.NOT_VERIFIED:
      return { Icon: XCircle, className: 'text-accent-red' };
    case FindingStatus.BLOCKED:
      return { Icon: AlertTriangle, className: 'text-amber-400' };
    case FindingStatus.SKIPPED:
      return { Icon: MinusCircle, className: 'text-text-dim' };
    default:
      return { Icon: MinusCircle, className: 'text-text-dim' };
  }
}

// ──────────────────────────────────────────────────────
// Component
// ──────────────────────────────────────────────────────

interface BatchReportViewerProps {
  batchReport: RemediationBatchReport;
  githubStatus?: GitHubConnectionStatus | null;
  onConnectGitHub?: () => void;
}

export const BatchReportViewer: React.FC<BatchReportViewerProps> = ({
  batchReport,
  githubStatus,
  onConnectGitHub,
}) => {
  const [expandedFindingId, setExpandedFindingId] = useState<string | null>(null);

  const [pubState, setPubState] = useState<PublicationState>('IDLE');
  const [pubResult, setPubResult] = useState<PublicationResult | null>(null);
  const [pubError, setPubError] = useState<string | null>(null);

  const isGitHubConnected = githubStatus?.connected === true;
  const hasVerifiedFixes = batchReport.verified_count > 0;

  const aggregate =
    AGGREGATE_DISPLAY[batchReport.aggregate_status] || AGGREGATE_DISPLAY[BatchStatus.FAILED];
  const AggregateIcon = aggregate.icon;

  const handleToggleFinding = (findingId: string) => {
    setExpandedFindingId((prev) => (prev === findingId ? null : findingId));
  };

  const handlePublishBatch = async () => {
    if (!hasVerifiedFixes || !isGitHubConnected) return;

    setPubState('PUBLISHING');
    setPubError(null);

    try {
      const result = await GitHubService.publishBatchRemediation(batchReport.queue_id);
      setPubResult(result);
      setPubState('PUBLISHED');
    } catch (err: any) {
      console.error('Batch publication failed:', err);
      setPubState('PUBLISH_FAILED');

      const errorData = err.response?.data?.detail;
      const errorCode = typeof errorData === 'object' ? errorData.error : null;
      const errorMessage = typeof errorData === 'object' ? errorData.message : errorData || err.message;

      if (errorCode === 'BASE_COMMIT_STALE') {
        setPubError('Your repository default branch moved after AccessiFix verified this batch. Please re-run batch remediation on the latest commit.');
      } else if (errorCode === 'NOT_VERIFIED') {
        setPubError('No verified remediations found in this batch.');
      } else if (errorCode === 'GITHUB_NOT_CONNECTED') {
        setPubError('Connect GitHub before opening a Pull Request.');
      } else if (errorCode === 'INVALID_PATCH_FINGERPRINT') {
        setPubError('Patch verification fingerprint mismatch. Please re-run batch remediation.');
      } else {
        setPubError(errorMessage || 'Failed to publish Pull Request to GitHub. Please check repository permissions.');
      }
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* ── Aggregate status header ── */}
      <div
        className={`p-6 rounded-2xl border flex items-start gap-4 backdrop-blur-md ${aggregate.bgClass} ${aggregate.borderClass}`}
      >
        <AggregateIcon
          className={`w-8 h-8 flex-shrink-0 ${aggregate.textClass}`}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2
            className={`text-2xl font-bold font-heading tracking-wide ${aggregate.textClass}`}
          >
            {aggregate.label.toUpperCase()}
          </h2>
          <p className={`mt-1 text-sm ${aggregate.textClass} opacity-80`}>
            {aggregate.description}
          </p>
        </div>
      </div>

      {/* ── Summary statistics ── */}
      <div className="bg-bg-card p-5 rounded-2xl border border-border-subtle shadow-lg backdrop-blur-md">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="w-5 h-5 text-accent-blue" aria-hidden="true" />
          <h3 className="font-medium text-white">Batch Summary</h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-center">
          <div className="bg-bg-darker p-3 rounded-xl border border-border-subtle">
            <div className="text-2xl font-bold font-mono text-white">
              {batchReport.total_findings}
            </div>
            <div className="text-[10px] font-mono text-text-muted uppercase mt-1">Total</div>
          </div>
          <div className="bg-bg-darker p-3 rounded-xl border border-border-subtle">
            <div className="text-2xl font-bold font-mono text-accent-green">
              {batchReport.verified_count}
            </div>
            <div className="text-[10px] font-mono text-text-muted uppercase mt-1">Verified</div>
          </div>
          <div className="bg-bg-darker p-3 rounded-xl border border-border-subtle">
            <div className="text-2xl font-bold font-mono text-accent-red">
              {batchReport.failed_count}
            </div>
            <div className="text-[10px] font-mono text-text-muted uppercase mt-1">Failed</div>
          </div>
          <div className="bg-bg-darker p-3 rounded-xl border border-border-subtle">
            <div className="text-2xl font-bold font-mono text-amber-400">
              {batchReport.blocked_count}
            </div>
            <div className="text-[10px] font-mono text-text-muted uppercase mt-1">Blocked</div>
          </div>
          <div className="bg-bg-darker p-3 rounded-xl border border-border-subtle">
            <div className="text-2xl font-bold font-mono text-text-dim">
              {batchReport.skipped_count}
            </div>
            <div className="text-[10px] font-mono text-text-muted uppercase mt-1">Skipped</div>
          </div>
        </div>

        {/* Repository metadata */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono text-text-dim">
          <div className="flex items-center gap-2">
            <GitBranch className="w-3.5 h-3.5 text-text-muted flex-shrink-0" aria-hidden="true" />
            <span className="text-text-muted">Repository:</span>{' '}
            <span className="text-white truncate">{batchReport.repository}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-text-muted">Base SHA:</span>{' '}
            <span className="text-white">{batchReport.base_commit_sha.slice(0, 7)}</span>
            <span className="text-text-muted mx-1">→</span>
            <span className="text-text-muted">Final SHA:</span>{' '}
            <span className="text-accent-green">
              {batchReport.final_working_sha.slice(0, 7)}
            </span>
          </div>
        </div>
      </div>

      {/* ── GitHub Batch Verified Patch Publication Card ── */}
      {hasVerifiedFixes && (
        <div className="bg-bg-card p-6 rounded-2xl border border-accent-blue/30 backdrop-blur-md shadow-xl relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <GitPullRequest className="w-5 h-5 text-accent-blue" />
                <h3 className="font-heading font-medium text-white text-lg">Verified Batch GitHub Publication</h3>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-accent-blue/10 text-accent-blue border border-accent-blue/30">
                  {batchReport.verified_count} Verified Fixes
                </span>
              </div>
              <p className="text-sm text-text-dim max-w-xl">
                {batchReport.verified_count} of {batchReport.total_findings} fixes passed sandbox verification. AccessiFix will automatically create a branch with cumulative verified commits and open a single Pull Request on GitHub.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {pubState === 'PUBLISHED' && pubResult ? (
                <a
                  href={pubResult.pull_request_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 text-sm font-medium text-white py-2.5 px-5 rounded-xl bg-accent-green/20 border border-accent-green/50 hover:bg-accent-green/30 transition-all shadow-[0_0_15px_rgba(52,211,153,0.2)]"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>View Batch PR #{pubResult.pull_request_number || ''} ↗</span>
                </a>
              ) : !isGitHubConnected ? (
                <button
                  onClick={onConnectGitHub || (() => GitHubService.startAuthorization())}
                  className="inline-flex items-center justify-center gap-2 text-sm font-medium text-white py-2.5 px-5 rounded-xl bg-white/10 border border-white/20 hover:bg-white/15 transition-all shadow-md"
                  aria-label="Connect GitHub Account to publish batch"
                >
                  <GitHubIcon className="w-4 h-4" />
                  <span>Connect GitHub to Publish</span>
                </button>
              ) : (
                <button
                  onClick={handlePublishBatch}
                  disabled={pubState === 'PUBLISHING'}
                  className="inline-flex items-center justify-center gap-2 text-sm font-medium text-white py-2.5 px-5 rounded-xl bg-accent-blue/25 border border-accent-blue/50 hover:bg-accent-blue/35 transition-all shadow-[0_0_15px_rgba(56,189,248,0.2)] disabled:opacity-50"
                  aria-label="Publish Verified Batch to GitHub"
                >
                  {pubState === 'PUBLISHING' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-accent-blue" />
                      <span>Publishing cumulative batch PR...</span>
                    </>
                  ) : (
                    <>
                      <GitPullRequest className="w-4 h-4" />
                      <span>Publish Verified Batch to GitHub</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Publication Success Details Banner */}
          {pubState === 'PUBLISHED' && pubResult && (
            <div className="mt-5 p-4 bg-accent-green/10 border border-accent-green/30 rounded-xl space-y-2 text-xs">
              <div className="flex items-center gap-2 text-accent-green font-medium text-sm">
                <CheckCircle2 className="w-4 h-4" />
                <span>Batch Pull Request Created Successfully</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-text-dim pt-1 font-mono">
                <div><span className="text-text-muted">Repository:</span> <span className="text-white">{pubResult.repository}</span></div>
                <div><span className="text-text-muted">Branch:</span> <span className="text-accent-blue">{pubResult.branch}</span></div>
                <div><span className="text-text-muted">Commit:</span> <span className="text-white">{pubResult.commit_sha.slice(0, 7)}</span></div>
              </div>
            </div>
          )}

          {/* Publication Failure Error Banner */}
          {pubState === 'PUBLISH_FAILED' && pubError && (
            <div className="mt-5 p-4 bg-red-900/20 border border-red-500/40 rounded-xl flex items-start gap-3 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-accent-red flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <strong className="text-red-400 font-semibold text-sm">Publication Blocked</strong>
                <p>{pubError}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Finding results list (expandable) ── */}
      <div className="bg-bg-card rounded-2xl border border-border-subtle shadow-lg backdrop-blur-md overflow-hidden">
        <div className="px-5 py-4 border-b border-border-subtle">
          <h3 className="font-medium text-white text-sm">Finding Results</h3>
          <p className="text-[10px] font-mono text-text-muted mt-0.5">
            Click a finding to inspect its evidence
          </p>
        </div>

        <div className="divide-y divide-border-subtle" role="list" aria-label="Batch finding results">
          {batchReport.findings.map((finding: CanonicalFinding, index: number) => {
            const isExpanded = expandedFindingId === finding.finding_id;
            const { Icon: StatusIcon, className: iconClass } = getStatusIcon(finding.status);
            const findingReport: RemediationReport | undefined =
              batchReport.reports[finding.finding_id] || undefined;

            return (
              <div key={finding.finding_id} role="listitem">
                {/* Collapsed row */}
                <button
                  className="w-full px-5 py-3.5 flex items-center gap-3 text-left hover:bg-white/[0.02] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#408afa]"
                  onClick={() => handleToggleFinding(finding.finding_id)}
                  aria-expanded={isExpanded}
                  aria-controls={`finding-detail-${finding.finding_id}`}
                  aria-label={`Finding ${index + 1}: ${finding.rule_id}, ${finding.status}`}
                >
                  <span className="flex-shrink-0">
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-text-muted" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-text-muted" />
                    )}
                  </span>

                  <StatusIcon className={`w-4 h-4 flex-shrink-0 ${iconClass}`} aria-hidden="true" />

                  <span className="text-xs font-mono text-text-muted flex-shrink-0">
                    #{index + 1}
                  </span>

                  <code className="text-sm font-mono text-white font-medium truncate">
                    {finding.rule_id}
                  </code>

                  <span className="text-xs text-text-dim truncate hidden sm:inline flex-1">
                    {finding.title}
                  </span>

                  <div className="flex items-center gap-2 flex-shrink-0 ml-auto">
                    <span className="text-[10px] font-mono text-text-muted capitalize">
                      {finding.severity}
                    </span>
                    {findingReport && (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-text-muted border border-white/10">
                        Report
                      </span>
                    )}
                  </div>
                </button>

                {/* Expanded detail */}
                {isExpanded && (
                  <div
                    id={`finding-detail-${finding.finding_id}`}
                    className="px-5 py-4 bg-bg-darker/30 border-t border-border-subtle"
                  >
                    <FindingResultCard
                      finding={finding}
                      findingIndex={index}
                      totalFindings={batchReport.total_findings}
                      report={findingReport}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
