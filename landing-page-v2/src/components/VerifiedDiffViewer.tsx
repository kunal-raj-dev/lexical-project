import React, { useState, useMemo } from 'react';
import { parseUnifiedDiff } from '../utils/diffParser';
import { 
  FileCode2, 
  Copy, 
  Check, 
  Columns, 
  Rows, 
  Plus, 
  Minus, 
  AlertCircle 
} from 'lucide-react';

interface VerifiedDiffViewerProps {
  unifiedDiff?: string;
  filePath?: string;
  startLine?: number;
  endLine?: number;
  componentName?: string;
  rationale?: string;
}

export const VerifiedDiffViewer: React.FC<VerifiedDiffViewerProps> = ({
  unifiedDiff,
  filePath,
  startLine,
  endLine,
  componentName,
  rationale,
}) => {
  const [viewMode, setViewMode] = useState<'side-by-side' | 'unified'>('side-by-side');
  const [copiedFile, setCopiedFile] = useState(false);
  const [copiedDiff, setCopiedDiff] = useState(false);

  const parsed = useMemo(() => parseUnifiedDiff(unifiedDiff), [unifiedDiff]);

  const displayFile = filePath || parsed.newFileName || parsed.oldFileName || 'Target File';

  const handleCopyFilePath = () => {
    if (displayFile) {
      navigator.clipboard.writeText(displayFile);
      setCopiedFile(true);
      setTimeout(() => setCopiedFile(false), 2000);
    }
  };

  const handleCopyDiff = () => {
    if (unifiedDiff) {
      navigator.clipboard.writeText(unifiedDiff);
      setCopiedDiff(true);
      setTimeout(() => setCopiedDiff(false), 2000);
    }
  };

  if (!unifiedDiff || !unifiedDiff.trim()) {
    return (
      <div className="bg-bg-card border border-border-subtle rounded-2xl p-6 text-center text-text-muted">
        <FileCode2 className="w-8 h-8 mx-auto mb-2 text-text-dim opacity-50" />
        <p className="text-sm">Source diff unavailable for this remediation.</p>
      </div>
    );
  }

  if (parsed.isMalformed) {
    return (
      <div className="bg-bg-card border border-border-subtle rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-yellow-400 text-sm font-medium">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>Unable to parse structured hunks. Raw verified diff:</span>
        </div>
        <div className="bg-bg-darker p-4 rounded-xl font-mono text-xs overflow-x-auto border border-border-subtle">
          <pre className="text-text-main whitespace-pre-wrap">{unifiedDiff}</pre>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-bg-card border border-border-subtle rounded-2xl overflow-hidden shadow-2xl backdrop-blur-xl">
      {/* File Header & Action Bar */}
      <div className="bg-bg-darker/90 border-b border-border-subtle px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* File information & Badges */}
        <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
          <div className="w-7 h-7 rounded-lg bg-accent-blue/10 border border-accent-blue/30 flex items-center justify-center text-accent-blue flex-shrink-0">
            <FileCode2 className="w-3.5 h-3.5" />
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-sm text-white font-medium truncate" title={displayFile}>
              {displayFile}
            </span>
            <button
              onClick={handleCopyFilePath}
              className="p-1 rounded text-text-dim hover:text-white hover:bg-white/5 transition-colors"
              title="Copy file path"
              aria-label="Copy file path"
            >
              {copiedFile ? <Check className="w-3.5 h-3.5 text-accent-green" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          {componentName && (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">
              {componentName}
            </span>
          )}

          {startLine !== undefined && endLine !== undefined && (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-text-dim border border-border-subtle">
              Lines {startLine}–{endLine}
            </span>
          )}

          {/* Stats */}
          <div className="flex items-center gap-1.5 text-xs font-mono">
            {parsed.stats.additions > 0 && (
              <span className="text-accent-green flex items-center">
                <Plus className="w-3 h-3" />
                {parsed.stats.additions}
              </span>
            )}
            {parsed.stats.deletions > 0 && (
              <span className="text-accent-red flex items-center">
                <Minus className="w-3 h-3" />
                {parsed.stats.deletions}
              </span>
            )}
          </div>
        </div>

        {/* View Mode Switcher & Copy Controls */}
        <div className="flex items-center gap-2 self-end md:self-center">
          <button
            onClick={handleCopyDiff}
            className="flex items-center gap-1.5 text-xs font-mono text-text-dim hover:text-white px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-border-subtle transition-all"
            aria-label="Copy raw diff"
          >
            {copiedDiff ? <Check className="w-3.5 h-3.5 text-accent-green" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedDiff ? 'Copied' : 'Copy Diff'}</span>
          </button>

          <div className="inline-flex p-0.5 rounded-lg bg-bg-darker border border-border-subtle" role="tablist" aria-label="Diff view mode">
            <button
              onClick={() => setViewMode('side-by-side')}
              role="tab"
              aria-selected={viewMode === 'side-by-side'}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                viewMode === 'side-by-side'
                  ? 'bg-accent-blue/20 text-accent-blue shadow-sm'
                  : 'text-text-dim hover:text-white'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Side-by-Side</span>
            </button>
            <button
              onClick={() => setViewMode('unified')}
              role="tab"
              aria-selected={viewMode === 'unified'}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                viewMode === 'unified'
                  ? 'bg-accent-blue/20 text-accent-blue shadow-sm'
                  : 'text-text-dim hover:text-white'
              }`}
            >
              <Rows className="w-3.5 h-3.5" />
              <span>Unified</span>
            </button>
          </div>
        </div>
      </div>

      {/* Rationale header if present */}
      {rationale && (
        <div className="bg-bg-darker/40 px-5 py-2.5 border-b border-border-subtle text-xs text-text-dim italic">
          <span className="font-semibold text-text-muted not-italic">Remediation Intent:</span> {rationale}
        </div>
      )}

      {/* Diff Code Container */}
      <div className="overflow-x-auto font-mono text-xs bg-[#0b0e14]">
        {parsed.hunks.map((hunk, hIdx) => (
          <div key={hIdx} className="border-b border-border-subtle last:border-b-0">
            {/* Hunk Header */}
            <div className="bg-bg-darker/80 px-4 py-1.5 text-[11px] text-text-dim border-b border-border-subtle/50 select-none flex items-center gap-2">
              <span className="text-accent-blue/80 font-medium">{hunk.header}</span>
            </div>

            {/* Side-by-Side View Mode */}
            {viewMode === 'side-by-side' && (
              <div className="min-w-[700px]">
                {/* Column Headers */}
                <div className="grid grid-cols-2 border-b border-border-subtle/40 bg-bg-darker/40 text-[11px] text-text-dim font-medium select-none">
                  <div className="px-4 py-1 border-r border-border-subtle/40">Original Source</div>
                  <div className="px-4 py-1">Remediated Source</div>
                </div>

                <div className="divide-y divide-border-subtle/20">
                  {hunk.sideBySidePairs.map((pair, pIdx) => {
                    const left = pair.left;
                    const right = pair.right;

                    const isLeftDel = left?.type === 'deletion';
                    const isRightAdd = right?.type === 'addition';

                    return (
                      <div key={pIdx} className="grid grid-cols-2 group">
                        {/* Left Pane (Original) */}
                        <div
                          className={`flex items-start border-r border-border-subtle/30 ${
                            isLeftDel
                              ? 'bg-red-950/30 text-red-200'
                              : left
                              ? 'bg-transparent text-text-main'
                              : 'bg-white/[0.01]'
                          }`}
                        >
                          <span className="w-10 px-2 py-0.5 text-right text-text-dim select-none bg-black/20 flex-shrink-0">
                            {left?.oldLineNumber ?? ''}
                          </span>
                          <span className="w-5 text-center select-none flex-shrink-0 text-text-dim">
                            {isLeftDel ? '-' : ' '}
                          </span>
                          <pre className="px-2 py-0.5 whitespace-pre-wrap break-all flex-1 font-mono">
                            {left?.content ?? ' '}
                          </pre>
                        </div>

                        {/* Right Pane (Remediated) */}
                        <div
                          className={`flex items-start ${
                            isRightAdd
                              ? 'bg-green-950/30 text-green-200'
                              : right
                              ? 'bg-transparent text-text-main'
                              : 'bg-white/[0.01]'
                          }`}
                        >
                          <span className="w-10 px-2 py-0.5 text-right text-text-dim select-none bg-black/20 flex-shrink-0">
                            {right?.newLineNumber ?? ''}
                          </span>
                          <span className="w-5 text-center select-none flex-shrink-0 text-text-dim">
                            {isRightAdd ? '+' : ' '}
                          </span>
                          <pre className="px-2 py-0.5 whitespace-pre-wrap break-all flex-1 font-mono">
                            {right?.content ?? ' '}
                          </pre>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Unified View Mode */}
            {viewMode === 'unified' && (
              <div className="min-w-[550px] divide-y divide-border-subtle/20">
                {hunk.lines.map((line, lIdx) => {
                  const isAdd = line.type === 'addition';
                  const isDel = line.type === 'deletion';

                  return (
                    <div
                      key={lIdx}
                      className={`flex items-start ${
                        isAdd
                          ? 'bg-green-950/30 text-green-200'
                          : isDel
                          ? 'bg-red-950/30 text-red-200'
                          : 'text-text-main'
                      }`}
                    >
                      {/* Old Line Number */}
                      <span className="w-10 px-2 py-0.5 text-right text-text-dim select-none bg-black/20 flex-shrink-0">
                        {line.oldLineNumber ?? ''}
                      </span>
                      {/* New Line Number */}
                      <span className="w-10 px-2 py-0.5 text-right text-text-dim select-none bg-black/20 flex-shrink-0">
                        {line.newLineNumber ?? ''}
                      </span>
                      {/* Symbol */}
                      <span className="w-5 text-center select-none flex-shrink-0 text-text-dim font-bold">
                        {isAdd ? '+' : isDel ? '-' : ' '}
                      </span>
                      {/* Code content */}
                      <pre className="px-2 py-0.5 whitespace-pre-wrap break-all flex-1 font-mono">
                        {line.content}
                      </pre>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
