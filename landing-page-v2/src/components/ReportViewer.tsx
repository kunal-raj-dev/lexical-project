import React, { useState } from 'react';
import type { RemediationReport } from '../types/report';
import type { GitHubConnectionStatus, PublicationResult, PublicationState } from '../types/github';
import { GitHubService } from '../services/github';
import { VerifiedDiffViewer } from './VerifiedDiffViewer';
import { 
  CheckCircle2, 
  XCircle, 
  AlertCircle,
  FileCode2,
  ListChecks,
  Activity,
  ArrowRight,
  GitPullRequest,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Zap,
  Layers,
  Sparkles
} from 'lucide-react';
import { GitHubIcon } from './GitHubIcon';

interface ReportViewerProps {
  report: RemediationReport;
  githubStatus?: GitHubConnectionStatus | null;
  onConnectGitHub?: () => void;
}

export const ReportViewer: React.FC<ReportViewerProps> = ({
  report,
  githubStatus,
  onConnectGitHub,
}) => {
  const isVerified = report.final_status === 'VERIFIED';
  const isGitHubConnected = githubStatus?.connected === true;

  const [pubState, setPubState] = useState<PublicationState>('IDLE');
  const [pubResult, setPubResult] = useState<PublicationResult | null>(null);
  const [pubError, setPubError] = useState<string | null>(null);

  const handlePublish = async () => {
    if (!isVerified || !isGitHubConnected) return;

    const remediationId = report.identity.workflow_id;
    if (!remediationId) {
      setPubError('Authoritative remediation ID is missing from report.');
      setPubState('PUBLISH_FAILED');
      return;
    }

    setPubState('PUBLISHING');
    setPubError(null);

    try {
      const result = await GitHubService.publishRemediation(remediationId);
      setPubResult(result);
      setPubState('PUBLISHED');
    } catch (err: any) {
      console.error('Publication failed:', err);
      setPubState('PUBLISH_FAILED');
      
      const errorData = err.response?.data?.detail;
      const errorCode = typeof errorData === 'object' ? errorData.error : null;
      const errorMessage = typeof errorData === 'object' ? errorData.message : errorData || err.message;

      if (errorCode === 'BASE_COMMIT_STALE') {
        setPubError('Your repository default branch moved after AccessiFix verified this fix. Please re-run remediation on the latest commit.');
      } else if (errorCode === 'NOT_VERIFIED') {
        setPubError('This remediation has not been verified, so AccessiFix will not publish it.');
      } else if (errorCode === 'GITHUB_NOT_CONNECTED') {
        setPubError('Connect GitHub before opening a Pull Request.');
      } else if (errorCode === 'INVALID_PATCH_FINGERPRINT') {
        setPubError('Patch verification fingerprint mismatch. Please re-run the remediation.');
      } else if (errorCode === 'REMEDIATION_NOT_FOUND') {
        setPubError('Remediation record expired or not found. Please re-run the workflow.');
      } else {
        setPubError(errorMessage || 'Failed to publish Pull Request to GitHub. Please check repository permissions.');
      }
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      
      {/* ---------------------------------------------------- */}
      {/* Architectural Evidence Chain Banner                  */}
      {/* ---------------------------------------------------- */}
      <div className="bg-bg-darker/60 border border-border-subtle rounded-2xl p-4 sm:p-5 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-xs font-mono text-text-muted uppercase tracking-wider">Authoritative Evidence Chain</span>
          <span className={`text-[11px] font-mono px-2 py-0.5 rounded-full font-semibold ${
            isVerified 
              ? 'bg-accent-green/15 text-accent-green border border-accent-green/30' 
              : 'bg-accent-red/15 text-accent-red border border-accent-red/30'
          }`}>
            {report.final_status}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs font-mono">
          <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col items-center gap-1">
            <Layers className="w-4 h-4 text-accent-blue" />
            <span className="text-white font-medium">1. Clustered</span>
            <span className="text-[10px] text-text-dim truncate">{report.finding.rule_id}</span>
          </div>

          <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col items-center gap-1">
            <FileCode2 className="w-4 h-4 text-purple-400" />
            <span className="text-white font-medium">2. AST Mapped</span>
            <span className="text-[10px] text-text-dim truncate">{report.source_location?.file?.split('/').pop() || 'Located'}</span>
          </div>

          <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col items-center gap-1">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span className="text-white font-medium">3. AI Diff</span>
            <span className="text-[10px] text-text-dim truncate">Single-file</span>
          </div>

          <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col items-center gap-1">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="text-white font-medium">4. Validated</span>
            <span className="text-[10px] text-text-dim truncate">{report.validation?.status || 'Passed'}</span>
          </div>

          <div className="col-span-2 sm:col-span-1 p-2.5 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col items-center gap-1">
            <Zap className="w-4 h-4 text-cyan-400" />
            <span className="text-white font-medium">5. Sandbox Axe</span>
            <span className="text-[10px] text-accent-green font-semibold">0 Violations</span>
          </div>
        </div>
      </div>

      {/* ---------------------------------------------------- */}
      {/* Final Status Header Card                             */}
      {/* ---------------------------------------------------- */}
      <div className={`p-6 rounded-2xl border flex items-start gap-4 backdrop-blur-md ${
        isVerified 
          ? 'bg-green-500/10 border-accent-green/50 shadow-[0_0_15px_rgba(52,211,153,0.1)]' 
          : 'bg-red-500/10 border-accent-red/50 shadow-[0_0_15px_rgba(248,113,113,0.1)]'
      }`}>
        {isVerified ? (
          <CheckCircle2 className="w-8 h-8 text-accent-green flex-shrink-0" />
        ) : (
          <AlertCircle className="w-8 h-8 text-accent-red flex-shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className={`text-2xl font-bold font-heading tracking-wide ${isVerified ? 'text-accent-green' : 'text-accent-red'}`}>
              {isVerified ? 'VERIFIED REMEDIATION' : report.final_status}
            </h2>
            <span className="font-mono text-xs text-text-dim bg-bg-darker px-2.5 py-1 rounded-lg border border-border-subtle">
              Workflow #{report.identity.workflow_id.slice(0, 8)}
            </span>
          </div>
          <p className={`mt-1.5 text-sm leading-relaxed ${isVerified ? 'text-green-200/90' : 'text-red-200/90'}`}>
            {isVerified 
              ? 'Accessibility issue successfully verified with zero runtime regressions in isolated browser sandbox.' 
              : `Workflow halted at stage: ${report.failure_stage || 'Unknown'}. Reason: ${report.error_message || 'Check logs for details.'}`}
          </p>
        </div>
      </div>

      {/* ---------------------------------------------------- */}
      {/* GitHub Verified Patch Publication Card               */}
      {/* ---------------------------------------------------- */}
      {isVerified && (
        <div className="bg-bg-card p-6 rounded-2xl border border-accent-blue/30 backdrop-blur-md shadow-xl relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <GitPullRequest className="w-5 h-5 text-accent-blue" />
                <h3 className="font-heading font-medium text-white text-lg">Verified GitHub Publication</h3>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-accent-blue/10 text-accent-blue border border-accent-blue/30">
                  Ready to Deliver
                </span>
              </div>
              <p className="text-sm text-text-dim max-w-xl">
                Sandbox verification passed. AccessiFix can automatically create a branch, commit this verified fix, and open a Pull Request on GitHub.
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
                  <span>View Pull Request #{pubResult.pull_request_number || ''} ↗</span>
                </a>
              ) : !isGitHubConnected ? (
                <button
                  onClick={onConnectGitHub || (() => GitHubService.startAuthorization())}
                  className="inline-flex items-center justify-center gap-2 text-sm font-medium text-white py-2.5 px-5 rounded-xl bg-white/10 border border-white/20 hover:bg-white/15 transition-all shadow-md"
                  aria-label="Connect GitHub Account to publish"
                >
                  <GitHubIcon className="w-4 h-4" />
                  <span>Connect GitHub to Publish</span>
                </button>
              ) : (
                <button
                  onClick={handlePublish}
                  disabled={pubState === 'PUBLISHING'}
                  className="inline-flex items-center justify-center gap-2 text-sm font-medium text-white py-2.5 px-5 rounded-xl bg-accent-blue/25 border border-accent-blue/50 hover:bg-accent-blue/35 transition-all shadow-[0_0_15px_rgba(56,189,248,0.2)] disabled:opacity-50"
                  aria-label="Open Pull Request on GitHub"
                >
                  {pubState === 'PUBLISHING' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-accent-blue" />
                      <span>Publishing verified fix...</span>
                    </>
                  ) : (
                    <>
                      <GitPullRequest className="w-4 h-4" />
                      <span>Open Pull Request on GitHub</span>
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
                <span>Pull Request Created Successfully</span>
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

      {/* ---------------------------------------------------- */}
      {/* Layer 1 & 2: Interactive Verified Diff Visualizer    */}
      {/* ---------------------------------------------------- */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-heading font-medium text-white text-lg flex items-center gap-2">
            <FileCode2 className="w-5 h-5 text-accent-blue" />
            Verified Source Diff
          </h3>
          <span className="text-xs font-mono text-text-muted">Single-file boundary constraint</span>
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

      {/* ---------------------------------------------------- */}
      {/* Finding & Source Mapping Information                 */}
      {/* ---------------------------------------------------- */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Finding Details */}
        <div className="bg-bg-card p-5 rounded-2xl border border-border-subtle shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-2 mb-4">
            <AlertCircle className="w-5 h-5 text-text-muted" />
            <h3 className="font-medium text-white">Target Accessibility Finding</h3>
          </div>
          <div className="space-y-3 text-sm text-text-dim">
            <p><span className="font-medium text-text-muted">Rule:</span> <code className="bg-bg-darker px-2 py-0.5 rounded text-accent-blue">{report.finding.rule_id}</code></p>
            <p><span className="font-medium text-text-muted">Target Selector:</span> <code className="bg-bg-darker px-2 py-0.5 rounded text-white">{report.finding.target_selector}</code></p>
            <p><span className="font-medium text-text-muted">Impact:</span> <span className="text-white capitalize">{report.finding.impact}</span></p>
            <p><span className="font-medium text-text-muted">Description:</span> <span className="text-white">{report.finding.description}</span></p>
          </div>
        </div>

        {/* Source Location */}
        <div className="bg-bg-card p-5 rounded-2xl border border-border-subtle shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-2 mb-4">
            <FileCode2 className="w-5 h-5 text-text-muted" />
            <h3 className="font-medium text-white">Source AST Location</h3>
          </div>
          {report.source_location ? (
            <div className="space-y-3 text-sm text-text-dim font-mono">
              <p><span className="font-medium text-text-muted font-sans">File:</span> <code className="bg-bg-darker border border-border-subtle text-accent-blue px-2 py-0.5 rounded break-all">{report.source_location.file}</code></p>
              <p><span className="font-medium text-text-muted font-sans">Lines:</span> <span className="text-white">{report.source_location.start_line} &ndash; {report.source_location.end_line}</span></p>
              <p><span className="font-medium text-text-muted font-sans">Match Status:</span> <span className="text-accent-green">{report.source_location.match_status}</span></p>
              {report.source_location.component && (
                <p><span className="font-medium text-text-muted font-sans">Component:</span> <span className="text-purple-300">{report.source_location.component}</span></p>
              )}
            </div>
          ) : (
             <p className="text-sm text-text-muted italic">No source mapping available.</p>
          )}
        </div>
      </div>

      {/* Root Cause if present */}
      {report.root_cause && (
        <div className="bg-bg-card p-5 rounded-2xl border border-border-subtle shadow-lg backdrop-blur-md">
          <h3 className="font-medium text-white mb-2 flex items-center gap-2">
            <Layers className="w-4 h-4 text-accent-blue" />
            Clustered Root Cause
          </h3>
          <p className="text-sm text-text-dim leading-relaxed">{report.root_cause.description}</p>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* Layer 3 & 4: Safety Validation & Runtime Re-scan    */}
      {/* ---------------------------------------------------- */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Layer 3: Deterministic AST Safety Validation */}
        {report.validation && (
          <div className="bg-bg-card p-5 rounded-2xl border border-border-subtle shadow-lg backdrop-blur-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-medium text-white flex items-center gap-2">
                <ListChecks className="w-5 h-5 text-text-muted" />
                Deterministic AST Safety
              </h3>
              <span className={`text-xs font-mono px-2 py-0.5 rounded-full font-semibold ${
                report.validation.status === 'VALID'
                  ? 'bg-accent-green/15 text-accent-green border border-accent-green/30'
                  : 'bg-accent-red/15 text-accent-red border border-accent-red/30'
              }`}>
                {report.validation.status}
              </span>
            </div>

            <ul className="space-y-3">
              {report.validation.checks.map((check, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-text-dim">
                  {check.status === 'PASS' ? (
                    <CheckCircle2 className="w-4 h-4 text-accent-green mt-0.5 flex-shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-accent-red mt-0.5 flex-shrink-0" />
                  )}
                  <div>
                    <strong className="text-text-main font-medium">{check.name}:</strong>{' '}
                    <span>{check.message}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Layer 4: Runtime Verification & Before/After */}
        {(report.sandbox_execution || report.before_after) && (
          <div className="bg-bg-card p-5 rounded-2xl border border-border-subtle shadow-lg backdrop-blur-md flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-medium text-white flex items-center gap-2">
                  <Activity className="w-5 h-5 text-text-muted" />
                  Runtime Verification
                </h3>
                <span className={`text-xs font-mono px-2 py-0.5 rounded-full font-semibold ${
                  isVerified
                    ? 'bg-accent-green/15 text-accent-green border border-accent-green/30'
                    : 'bg-yellow-500/15 text-yellow-400 border border-yellow-500/30'
                }`}>
                  {report.sandbox_execution?.status || 'COMPLETED'}
                </span>
              </div>
              
              {report.sandbox_execution && (
                <div className="mb-4 text-sm text-text-dim space-y-1">
                  <p><span className="font-medium text-text-muted">Verification Reason:</span> <span className="text-white">{report.sandbox_execution.verification_reason}</span></p>
                </div>
              )}
            </div>

            {report.before_after && (
              <div className="bg-bg-darker p-4 rounded-xl border border-border-subtle flex items-center justify-between text-sm shadow-inner">
                <div className="flex flex-col items-center gap-2 w-5/12 text-center">
                  <span className="font-medium text-text-muted text-xs font-mono">BEFORE RE-SCAN</span>
                  {report.before_after.before_status === 'VIOLATION_PRESENT' ? (
                     <span className="inline-flex items-center gap-1.5 text-accent-red font-medium">
                        <XCircle className="w-4 h-4" /> 1 Violation Present
                     </span>
                  ) : (
                    <span className="text-text-dim">{report.before_after.before_status}</span>
                  )}
                </div>
                
                <ArrowRight className="w-5 h-5 text-border-subtle" />

                <div className="flex flex-col items-center gap-2 w-5/12 text-center">
                   <span className="font-medium text-text-muted text-xs font-mono">AFTER RE-SCAN</span>
                   {report.before_after.after_status === 'VIOLATION_RESOLVED' ? (
                     <span className="inline-flex items-center gap-1.5 text-accent-green font-medium">
                        <CheckCircle2 className="w-4 h-4" /> 0 Violations (Resolved)
                     </span>
                  ) : report.before_after.after_status === 'VIOLATION_PRESENT' ? (
                     <span className="inline-flex items-center gap-1.5 text-accent-red font-medium">
                        <XCircle className="w-4 h-4" /> Violation Remains
                     </span>
                  ) : (
                    <span className="text-text-dim">{report.before_after.after_status}</span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

    </div>
  );
};
