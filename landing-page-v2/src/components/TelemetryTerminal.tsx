import React, { useEffect, useRef } from 'react';
import type { RemediationEvent, TelemetryStage } from '../types/telemetry';
import { CANONICAL_STAGES } from '../types/telemetry';
import { 
  CheckCircle2, 
  Loader2, 
  Circle, 
  AlertCircle, 
  Terminal,
  Activity,
  GitFork,
  Layers,
  Code2,
  FileCheck2,
  Cpu,
  ShieldCheck,
  Zap
} from 'lucide-react';

interface TelemetryTerminalProps {
  currentStage: TelemetryStage;
  stageIndex: number;
  totalStages: number;
  events: RemediationEvent[];
  isCompleted: boolean;
  isFailed: boolean;
  error?: string | null;
  finalStatus?: string | null;
}

const STAGE_ICONS: Record<string, React.ElementType> = {
  REPOSITORY_ACQUISITION: GitFork,
  ROOT_CAUSE_CLUSTERING: Layers,
  SOURCE_INTELLIGENCE: Code2,
  PATCH_PLANNING: FileCheck2,
  PATCH_GENERATION: Cpu,
  PATCH_VALIDATION: ShieldCheck,
  SANDBOX_VERIFICATION: Zap,
};

export const TelemetryTerminal: React.FC<TelemetryTerminalProps> = ({
  currentStage,
  stageIndex,
  totalStages,
  events,
  isCompleted,
  isFailed,
  error,
  finalStatus,
}) => {
  const terminalEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll terminal log as new events arrive
  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [events]);

  const progressPercent = Math.min(100, Math.round((Math.max(0, stageIndex) / (totalStages || 7)) * 100));

  return (
    <div className="bg-bg-card border border-border-subtle rounded-2xl shadow-2xl backdrop-blur-xl overflow-hidden mb-8">
      {/* Header bar */}
      <div className="bg-bg-darker/80 border-b border-border-subtle px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-accent-blue/10 border border-accent-blue/30 flex items-center justify-center text-accent-blue">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-heading font-medium text-white text-base">Remediation Telemetry</h2>
              {!isCompleted && !isFailed ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2 py-0.5 rounded-full bg-accent-blue/15 text-accent-blue border border-accent-blue/30">
                  <span className="w-2 h-2 rounded-full bg-accent-blue animate-ping" />
                  Live Stream
                </span>
              ) : isCompleted ? (
                <span className={`inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-full ${
                  finalStatus === 'VERIFIED'
                    ? 'bg-accent-green/15 text-accent-green border border-accent-green/30'
                    : 'bg-yellow-500/15 text-yellow-400 border border-yellow-500/30'
                }`}>
                  <CheckCircle2 className="w-3 h-3" /> {finalStatus || 'Finished'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-full bg-accent-red/15 text-accent-red border border-accent-red/30">
                  <AlertCircle className="w-3 h-3" /> Failed
                </span>
              )}
            </div>
            <p className="text-xs text-text-muted mt-0.5">
              Observing real-time execution across 7 deterministic verification milestones
            </p>
          </div>
        </div>

        {/* Progress summary indicator */}
        <div className="flex items-center gap-3 self-end sm:self-center">
          <div className="text-right">
            <span className="text-xs font-mono text-text-muted">Progress</span>
            <div className="text-sm font-mono text-white font-medium">
              Stage {Math.min(totalStages, stageIndex)} / {totalStages} ({progressPercent}%)
            </div>
          </div>
          <div className="w-20 bg-bg-darker border border-border-subtle h-2.5 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                isFailed ? 'bg-accent-red' : isCompleted ? 'bg-accent-green' : 'bg-accent-blue'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
        {/* Left Column: 7-Stage Milestone Step Tracker */}
        <div className="lg:col-span-5 p-6 border-b lg:border-b-0 lg:border-r border-border-subtle bg-bg-darker/30 space-y-4">
          <h3 className="text-xs font-mono text-text-muted uppercase tracking-wider mb-2">Milestone Stages</h3>
          
          <div className="space-y-3">
            {CANONICAL_STAGES.map((stage) => {
              const isPast = stageIndex > stage.index || (isCompleted && stageIndex >= stage.index);
              const isCurrent = stageIndex === stage.index && !isCompleted && !isFailed;
              const isStageFailed = isFailed && stage.id === currentStage;
              const IconComp = STAGE_ICONS[stage.id] || Terminal;

              return (
                <div
                  key={stage.id}
                  className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    isCurrent
                      ? 'bg-accent-blue/10 border-accent-blue/40 shadow-[0_0_12px_rgba(56,189,248,0.15)]'
                      : isPast
                      ? 'bg-white/[0.02] border-white/5 opacity-85'
                      : isStageFailed
                      ? 'bg-red-900/20 border-red-500/40'
                      : 'bg-transparent border-transparent opacity-40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                      isPast
                        ? 'bg-accent-green/15 text-accent-green'
                        : isCurrent
                        ? 'bg-accent-blue/20 text-accent-blue'
                        : isStageFailed
                        ? 'bg-accent-red/20 text-accent-red'
                        : 'bg-white/5 text-text-dim'
                    }`}>
                      <IconComp className="w-4 h-4" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-text-muted">#{stage.index}</span>
                        <h4 className="text-sm font-medium text-white truncate">{stage.name}</h4>
                      </div>
                      <p className="text-[11px] text-text-dim truncate">{stage.description}</p>
                    </div>
                  </div>

                  <div className="flex-shrink-0">
                    {isPast ? (
                      <CheckCircle2 className="w-4 h-4 text-accent-green" />
                    ) : isCurrent ? (
                      <Loader2 className="w-4 h-4 text-accent-blue animate-spin" />
                    ) : isStageFailed ? (
                      <AlertCircle className="w-4 h-4 text-accent-red" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-text-dim" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Live Streaming Terminal Console */}
        <div className="lg:col-span-7 flex flex-col h-[420px] bg-[#0c1017]">
          <div className="px-4 py-2.5 bg-bg-darker border-b border-border-subtle flex items-center justify-between text-xs font-mono text-text-muted">
            <div className="flex items-center gap-2">
              <Terminal className="w-3.5 h-3.5 text-accent-blue" />
              <span>Event Stream Output</span>
            </div>
            <span>{events.length} events emitted</span>
          </div>

          <div className="p-4 overflow-y-auto flex-1 font-mono text-xs space-y-2.5 scrollbar-thin scrollbar-thumb-white/10">
            {events.length === 0 && (
              <div className="text-text-dim italic text-center py-12">
                Waiting for telemetry events from Master Orchestrator...
              </div>
            )}

            {events.map((evt) => {
              const timeStr = evt.timestamp ? new Date(evt.timestamp).toLocaleTimeString() : '';
              const isError = evt.event_type === 'STAGE_FAILED' || evt.event_type === 'WORKFLOW_FAILED';
              const isSuccess = evt.event_type === 'STAGE_COMPLETED' || evt.event_type === 'WORKFLOW_COMPLETED';

              return (
                <div key={evt.event_id || evt.sequence} className="leading-relaxed flex items-start gap-2.5">
                  <span className="text-text-dim flex-shrink-0 select-none">[{timeStr}]</span>
                  
                  <span className={`px-1.5 py-0.2 rounded text-[10px] uppercase font-semibold flex-shrink-0 ${
                    isError
                      ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                      : isSuccess
                      ? 'bg-green-500/20 text-green-300 border border-green-500/30'
                      : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                  }`}>
                    {evt.stage}
                  </span>

                  <span className={isError ? 'text-red-300' : isSuccess ? 'text-green-200' : 'text-text-main'}>
                    {evt.message}
                  </span>
                </div>
              );
            })}

            <div ref={terminalEndRef} />
          </div>

          {/* Terminal Footer status */}
          {error && (
            <div className="p-3 bg-red-950/40 border-t border-red-500/30 flex items-center gap-2.5 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 text-accent-red flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
