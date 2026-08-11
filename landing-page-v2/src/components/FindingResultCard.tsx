import React from 'react';
import type { CanonicalFinding } from '../types/queue';
import type { RemediationReport } from '../types/report';
import { FindingStatus } from '../types/queue';
import { VerifiedDiffViewer } from './VerifiedDiffViewer';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  MinusCircle,
  FileCode2,
  MapPin,
  Shield,
  Info,
} from 'lucide-react';

// ──────────────────────────────────────────────────────
// Status display mapping
// ──────────────────────────────────────────────────────

interface StatusDisplay {
  icon: React.ElementType;
  label: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

const STATUS_DISPLAY: Record<string, StatusDisplay> = {
  [FindingStatus.VERIFIED]: {
    icon: CheckCircle2,
    label: 'Verified',
    bgClass: 'bg-green-500/10',
    textClass: 'text-accent-green',
    borderClass: 'border-accent-green/50',
  },
  [FindingStatus.NOT_VERIFIED]: {
    icon: XCircle,
    label: 'Not Verified',
    bgClass: 'bg-red-500/10',
    textClass: 'text-accent-red',
    borderClass: 'border-accent-red/50',
  },
  [FindingStatus.BLOCKED]: {
    icon: AlertTriangle,
    label: 'Blocked',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-400',
    borderClass: 'border-amber-500/50',
  },
  [FindingStatus.SKIPPED]: {
    icon: MinusCircle,
    label: 'Skipped',
    bgClass: 'bg-white/5',
    textClass: 'text-text-dim',
    borderClass: 'border-white/10',
  },
};

// ──────────────────────────────────────────────────────
// Component
// ──────────────────────────────────────────────────────

interface FindingResultCardProps {
  finding: CanonicalFinding;
  findingIndex: number;
  totalFindings: number;
  /** Authoritative report from backend, if available for this finding. */
  report?: RemediationReport | null;
}

export const FindingResultCard: React.FC<FindingResultCardProps> = ({
  finding,
  findingIndex,
  totalFindings,
  report,
}) => {
  const display = STATUS_DISPLAY[finding.status] || STATUS_DISPLAY[FindingStatus.SKIPPED];
  const ResultIcon = display.icon;
  const hasReport = report != null;
  const hasDiff = hasReport && report.patch?.unified_diff;

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* ── Header: Finding identity + result status ── */}
      <div
        className={`p-5 rounded-2xl border flex items-start gap-4 backdrop-blur-md ${display.bgClass} ${display.borderClass}`}
      >
        <ResultIcon
          className={`w-7 h-7 flex-shrink-0 mt-0.5 ${display.textClass}`}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h3
              className={`text-xl font-bold font-heading tracking-wide ${display.textClass}`}
            >
              {display.label.toUpperCase()}
            </h3>
            <span className="font-mono text-xs text-text-dim bg-bg-darker px-2.5 py-1 rounded-lg border border-border-subtle">
              Finding {findingIndex + 1} of {totalFindings}
            </span>
          </div>
          <p className={`mt-1.5 text-sm leading-relaxed ${display.textClass} opacity-80`}>
            {finding.status === FindingStatus.VERIFIED
              ? 'Accessibility fix verified with zero runtime regressions in sandbox.'
              : finding.status === FindingStatus.NOT_VERIFIED
              ? `Fix could not be verified. ${finding.error_message || 'Check the remediation report for details.'}`
              : finding.status === FindingStatus.BLOCKED
              ? `Finding blocked: ${finding.block_reason || 'AST conflict or ambiguous source mapping.'}`
              : 'Finding was skipped during batch execution.'}
          </p>
        </div>
      </div>

      {/* ── WHAT: Rule + problem ── */}
      <div className="bg-bg-card p-5 rounded-2xl border border-border-subtle shadow-lg backdrop-blur-md">
        <div className="flex items-center gap-2 mb-3">
          <Info className="w-4 h-4 text-accent-blue" aria-hidden="true" />
          <h4 className="font-medium text-white text-sm">Accessibility Finding</h4>
        </div>
        <div className="space-y-2 text-sm text-text-dim">
          <p>
            <span className="font-medium text-text-muted">Rule:</span>{' '}
            <code className="bg-bg-darker px-2 py-0.5 rounded text-accent-blue">
              {finding.rule_id}
            </code>
          </p>
          <p>
            <span className="font-medium text-text-muted">Severity:</span>{' '}
            <span className="text-white capitalize">{finding.severity}</span>
          </p>
          <p>
            <span className="font-medium text-text-muted">Description:</span>{' '}
            <span className="text-white">{finding.description}</span>
          </p>
          {finding.instance_count > 1 && (
            <p>
              <span className="font-medium text-text-muted">Occurrences:</span>{' '}
              <span className="text-white">{finding.instance_count}</span>
            </p>
          )}
        </div>
      </div>

      {/* ── WHERE: Source location ── */}
      {(finding.source_file || report?.source_location) && (
        <div className="bg-bg-card p-5 rounded-2xl border border-border-subtle shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-2 mb-3">
            <MapPin className="w-4 h-4 text-purple-400" aria-hidden="true" />
            <h4 className="font-medium text-white text-sm">Source Location</h4>
          </div>
          <div className="space-y-2 text-sm text-text-dim font-mono">
            {report?.source_location ? (
              <>
                <p>
                  <span className="font-medium text-text-muted font-sans">File:</span>{' '}
                  <code className="bg-bg-darker border border-border-subtle text-accent-blue px-2 py-0.5 rounded break-all">
                    {report.source_location.file}
                  </code>
                </p>
                <p>
                  <span className="font-medium text-text-muted font-sans">Lines:</span>{' '}
                  <span className="text-white">
                    {report.source_location.start_line} &ndash;{' '}
                    {report.source_location.end_line}
                  </span>
                </p>
                {report.source_location.component && (
                  <p>
                    <span className="font-medium text-text-muted font-sans">Component:</span>{' '}
                    <span className="text-purple-300">
                      {report.source_location.component}
                    </span>
                  </p>
                )}
                <p>
                  <span className="font-medium text-text-muted font-sans">Match:</span>{' '}
                  <span className="text-accent-green">
                    {report.source_location.match_status}
                  </span>
                </p>
              </>
            ) : (
              <p>
                <span className="font-medium text-text-muted font-sans">File:</span>{' '}
                <span className="text-white">{finding.source_file}</span>
              </p>
            )}
            {finding.source_component && !report?.source_location?.component && (
              <p>
                <span className="font-medium text-text-muted font-sans">Component:</span>{' '}
                <span className="text-purple-300">{finding.source_component}</span>
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── WHY: Backend verification evidence ── */}
      {hasReport && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Validation checks */}
          {report.validation && (
            <div className="bg-bg-card p-5 rounded-2xl border border-border-subtle shadow-lg backdrop-blur-md">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium text-white flex items-center gap-2 text-sm">
                  <Shield className="w-4 h-4 text-text-muted" aria-hidden="true" />
                  AST Safety Validation
                </h4>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold ${
                    report.validation.status === 'VALID'
                      ? 'bg-accent-green/15 text-accent-green border border-accent-green/30'
                      : 'bg-accent-red/15 text-accent-red border border-accent-red/30'
                  }`}
                >
                  {report.validation.status}
                </span>
              </div>
              <ul className="space-y-2">
                {report.validation.checks.map((check, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-text-dim">
                    {check.status === 'PASS' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-accent-green mt-0.5 flex-shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-accent-red mt-0.5 flex-shrink-0" />
                    )}
                    <span>
                      <strong className="text-text-main font-medium">{check.name}:</strong>{' '}
                      {check.message}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Sandbox result */}
          {report.sandbox_execution && (
            <div className="bg-bg-card p-5 rounded-2xl border border-border-subtle shadow-lg backdrop-blur-md">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium text-white flex items-center gap-2 text-sm">
                  <FileCode2 className="w-4 h-4 text-text-muted" aria-hidden="true" />
                  Sandbox Verification
                </h4>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold ${
                    report.sandbox_execution.status === 'VERIFIED'
                      ? 'bg-accent-green/15 text-accent-green border border-accent-green/30'
                      : 'bg-accent-red/15 text-accent-red border border-accent-red/30'
                  }`}
                >
                  {report.sandbox_execution.status}
                </span>
              </div>
              <p className="text-xs text-text-dim">
                <span className="font-medium text-text-muted">Reason:</span>{' '}
                <span className="text-white">
                  {report.sandbox_execution.verification_reason}
                </span>
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── CODE: Verified diff viewer ── */}
      {hasDiff && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-heading font-medium text-white text-sm flex items-center gap-2">
              <FileCode2 className="w-4 h-4 text-accent-blue" aria-hidden="true" />
              Verified Source Diff
            </h4>
            <span className="text-[10px] font-mono text-text-muted">
              Single-file boundary constraint
            </span>
          </div>
          <VerifiedDiffViewer
            unifiedDiff={report.patch?.unified_diff}
            filePath={report.source_location?.file}
            startLine={report.source_location?.start_line}
            endLine={report.source_location?.end_line}
            componentName={report.source_location?.component}
            rationale={report.patch?.rationale}
          />
        </div>
      )}

      {/* ── Blocked/Failed reason when no report ── */}
      {!hasReport && finding.status === FindingStatus.BLOCKED && finding.block_reason && (
        <div className="bg-amber-900/10 border border-amber-500/30 p-4 rounded-xl flex items-start gap-3 text-sm">
          <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
          <div>
            <strong className="text-amber-300 font-medium">Block Reason</strong>
            <p className="text-amber-200/80 mt-1">{finding.block_reason}</p>
          </div>
        </div>
      )}

      {!hasReport && finding.status === FindingStatus.NOT_VERIFIED && finding.error_message && (
        <div className="bg-red-900/10 border border-red-500/30 p-4 rounded-xl flex items-start gap-3 text-sm">
          <XCircle className="w-4 h-4 text-accent-red mt-0.5 flex-shrink-0" />
          <div>
            <strong className="text-red-300 font-medium">Error</strong>
            <p className="text-red-200/80 mt-1">{finding.error_message}</p>
          </div>
        </div>
      )}
    </div>
  );
};
