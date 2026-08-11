import React, { useCallback } from 'react';
import type { CanonicalFinding } from '../types/queue';
import { FindingStatus } from '../types/queue';
import {
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  Circle,
  AlertTriangle,
  MinusCircle,
  RotateCw,
} from 'lucide-react';

// ──────────────────────────────────────────────────────
// Status visual mapping
// ──────────────────────────────────────────────────────

interface StatusVisual {
  icon: React.ElementType;
  label: string;
  colorClass: string;
  badgeClass: string;
  animate?: boolean;
}

const STATUS_VISUALS: Record<FindingStatus, StatusVisual> = {
  [FindingStatus.DISCOVERED]: {
    icon: Circle,
    label: 'Discovered',
    colorClass: 'text-text-dim',
    badgeClass: 'bg-white/5 border-white/10 text-text-dim',
  },
  [FindingStatus.QUEUED]: {
    icon: Clock,
    label: 'Queued',
    colorClass: 'text-accent-blue/60',
    badgeClass: 'bg-blue-500/10 border-blue-500/20 text-blue-300',
  },
  [FindingStatus.RUNNING]: {
    icon: Loader2,
    label: 'Running',
    colorClass: 'text-accent-cyan',
    badgeClass: 'bg-cyan-500/15 border-cyan-400/30 text-cyan-300',
    animate: true,
  },
  [FindingStatus.VERIFIED]: {
    icon: CheckCircle2,
    label: 'Verified',
    colorClass: 'text-accent-green',
    badgeClass: 'bg-green-500/15 border-green-500/30 text-green-300',
  },
  [FindingStatus.NOT_VERIFIED]: {
    icon: XCircle,
    label: 'Not Verified',
    colorClass: 'text-accent-red',
    badgeClass: 'bg-red-500/15 border-red-500/30 text-red-300',
  },
  [FindingStatus.SKIPPED]: {
    icon: MinusCircle,
    label: 'Skipped',
    colorClass: 'text-text-dim',
    badgeClass: 'bg-white/5 border-white/10 text-text-dim',
  },
  [FindingStatus.BLOCKED]: {
    icon: AlertTriangle,
    label: 'Blocked',
    colorClass: 'text-amber-400',
    badgeClass: 'bg-amber-500/15 border-amber-500/30 text-amber-300',
  },
};

// ──────────────────────────────────────────────────────
// Severity badge mapping
// ──────────────────────────────────────────────────────

const SEVERITY_CLASSES: Record<string, string> = {
  critical: 'bg-red-500/20 text-red-300 border-red-500/30',
  serious: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  moderate: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  minor: 'bg-blue-500/15 text-blue-300 border-blue-500/20',
};

// ──────────────────────────────────────────────────────
// Component
// ──────────────────────────────────────────────────────

interface FindingQueueProps {
  findings: CanonicalFinding[];
  selectedFindingId: string | null;
  onSelectFinding: (finding: CanonicalFinding) => void;
}

export const FindingQueue: React.FC<FindingQueueProps> = ({
  findings,
  selectedFindingId,
  onSelectFinding,
}) => {
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, index: number) => {
      if (e.key === 'ArrowDown' && index < findings.length - 1) {
        e.preventDefault();
        const next = document.getElementById(`finding-row-${index + 1}`);
        next?.focus();
      } else if (e.key === 'ArrowUp' && index > 0) {
        e.preventDefault();
        const prev = document.getElementById(`finding-row-${index - 1}`);
        prev?.focus();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelectFinding(findings[index]);
      }
    },
    [findings, onSelectFinding]
  );

  if (findings.length === 0) {
    return (
      <div className="p-6 text-center text-text-dim text-sm italic">
        No findings in queue.
      </div>
    );
  }

  return (
    <div
      role="list"
      aria-label="Accessibility findings queue"
      className="divide-y divide-border-subtle"
    >
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {findings.filter((f) => f.status === FindingStatus.VERIFIED).length} of{' '}
        {findings.length} findings verified.
      </div>

      {findings.map((finding, index) => {
        const visual = STATUS_VISUALS[finding.status] || STATUS_VISUALS[FindingStatus.DISCOVERED];
        const StatusIcon = visual.icon;
        const isSelected = finding.finding_id === selectedFindingId;
        const isRunning = finding.status === FindingStatus.RUNNING;
        const sevClass = SEVERITY_CLASSES[finding.severity] || SEVERITY_CLASSES.minor;

        return (
          <div
            key={finding.finding_id}
            id={`finding-row-${index}`}
            role="listitem"
            tabIndex={0}
            aria-current={isSelected ? 'true' : undefined}
            aria-label={`Finding ${index + 1}: ${finding.rule_id}, ${finding.severity}, ${visual.label}`}
            className={`group px-4 py-3 cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#408afa] ${
              isSelected
                ? 'bg-accent-blue/10 border-l-2 border-l-accent-blue'
                : 'border-l-2 border-l-transparent hover:bg-white/[0.03]'
            } ${isRunning ? 'finding-running' : ''}`}
            onClick={() => onSelectFinding(finding)}
            onKeyDown={(e) => handleKeyDown(e, index)}
          >
            <div className="flex items-center gap-3">
              {/* Status icon */}
              <div className={`flex-shrink-0 ${visual.colorClass}`}>
                <StatusIcon
                  className={`w-4.5 h-4.5 ${visual.animate ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </div>

              {/* Finding info */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono text-text-muted">
                    #{index + 1}
                  </span>
                  <code className="text-sm font-mono text-white font-medium truncate">
                    {finding.rule_id}
                  </code>
                  {finding.retry_count > 0 && (
                    <span
                      className="inline-flex items-center gap-0.5 text-[10px] font-mono text-amber-400"
                      title={`Retried ${finding.retry_count} time(s)`}
                    >
                      <RotateCw className="w-3 h-3" aria-hidden="true" />
                      {finding.retry_count}
                    </span>
                  )}
                </div>
                <p className="text-xs text-text-dim truncate mt-0.5">
                  {finding.title}
                </p>
                {finding.source_file && (
                  <p className="text-[10px] font-mono text-text-dim truncate mt-0.5">
                    {finding.source_file.split('/').pop()}
                  </p>
                )}
              </div>

              {/* Right: severity + status + count */}
              <div className="flex items-center gap-2 flex-shrink-0">
                {finding.instance_count > 1 && (
                  <span className="text-[10px] font-mono text-text-muted bg-white/5 px-1.5 py-0.5 rounded">
                    ×{finding.instance_count}
                  </span>
                )}
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded border capitalize ${sevClass}`}
                >
                  {finding.severity}
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${visual.badgeClass}`}
                >
                  {visual.label}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
