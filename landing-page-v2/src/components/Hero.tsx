import React from 'react';
import { ArrowRight, ShieldCheck, Cpu, FileCode2, CheckCircle2, Terminal } from 'lucide-react';

interface HeroProps {
  onNavigate: (path: string) => void;
}

export const Hero: React.FC<HeroProps> = ({ onNavigate }) => {
  return (
    <section className="relative py-16 md:py-24 overflow-hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          {/* Hero Content Left */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-semibold uppercase tracking-wider text-accent-teal">
              <span className="w-2 h-2 rounded-full bg-accent-teal animate-pulse" />
              Automated Remediation Engine
            </div>

            <h1 className="font-heading font-medium text-4xl sm:text-5xl lg:text-6xl text-white tracking-tight leading-[1.15]">
              Fix Accessibility at the <br />
              <span className="bg-gradient-to-r from-accent-blue via-accent-teal to-accent-cyan bg-clip-text text-transparent">
                Source-Code Level.
              </span>
            </h1>

            <p className="text-text-muted text-base sm:text-lg max-w-2xl leading-relaxed">
              AccessiFix doesn&apos;t just list WCAG violations. It connects runtime Axe failures to exact repository files, generates constrained patches, validates them deterministically, and proves the fix through sandbox re-scanning.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <button 
                onClick={() => onNavigate('/app')}
                className="btn-neon py-3 px-8 text-base shadow-xl shadow-accent-blue/15"
              >
                <span>Open Developer Workspace</span>
                <ArrowRight className="w-5 h-5" />
              </button>
              
              <a 
                href="#architecture"
                className="inline-flex items-center justify-center gap-2 py-3 px-6 rounded-full bg-white/5 hover:bg-white/10 border border-border-subtle text-text-main font-medium text-sm transition-all"
              >
                <span>Explore Architecture</span>
              </a>
            </div>

            {/* Proof Badges */}
            <div className="pt-6 border-t border-white/5 grid grid-cols-3 gap-4 text-xs text-text-dim">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-accent-green flex-shrink-0" />
                <span>Deterministic Validation</span>
              </div>
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-accent-teal flex-shrink-0" />
                <span>AST Source Mapping</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-accent-blue flex-shrink-0" />
                <span>Sandbox Verified Fix</span>
              </div>
            </div>
          </div>

          {/* Hero Visual Right: Evidence Terminal Card */}
          <div className="lg:col-span-5">
            <div className="bg-bg-card border border-border-subtle rounded-2xl p-5 shadow-2xl backdrop-blur-xl relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-accent-blue/20 to-accent-teal/20 rounded-2xl blur-xl opacity-50 group-hover:opacity-75 transition-opacity pointer-events-none" />
              
              <div className="relative z-10 space-y-4">
                {/* Terminal Window Header */}
                <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-red-500/80" />
                    <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
                    <div className="w-3 h-3 rounded-full bg-green-500/80" />
                    <span className="ml-2 text-xs font-mono text-text-muted flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5 text-accent-blue" />
                      Remediation Pipeline
                    </span>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-accent-green/10 text-accent-green border border-accent-green/30 font-semibold">
                    STATUS: VERIFIED
                  </span>
                </div>

                {/* Step 1: Detection */}
                <div className="bg-bg-darker/90 p-3 rounded-xl border border-border-subtle space-y-1 text-xs">
                  <div className="flex justify-between text-text-muted font-mono">
                    <span className="text-red-400 font-semibold">1. Runtime Failure Detected</span>
                    <span>rule_id: image-alt</span>
                  </div>
                  <p className="text-text-main font-mono text-[11px]">
                    &lt;img class=&quot;avatar&quot; src=&quot;...&quot;&gt; missing alt text
                  </p>
                </div>

                {/* Step 2: Source Mapping */}
                <div className="bg-bg-darker/90 p-3 rounded-xl border border-border-subtle space-y-1 text-xs">
                  <div className="flex justify-between text-text-muted font-mono">
                    <span className="text-accent-teal font-semibold flex items-center gap-1">
                      <FileCode2 className="w-3 h-3" /> 2. AST Source Mapped
                    </span>
                    <span>Lines 14-18</span>
                  </div>
                  <p className="text-accent-blue font-mono text-[11px]">
                    src/components/UserAvatar.tsx
                  </p>
                </div>

                {/* Step 3: AI Patch */}
                <div className="bg-bg-darker/90 p-3 rounded-xl border border-border-subtle text-xs space-y-1">
                  <div className="text-text-muted font-mono text-[11px]">
                    3. AI Patch &amp; Validation Check
                  </div>
                  <div className="font-mono text-[11px] space-y-0.5">
                    <div className="text-red-400/80 line-through">- &lt;img className=&quot;avatar&quot; src=&quot;&#123;user.avatarUrl&#125;&quot; /&gt;</div>
                    <div className="text-accent-green font-medium">+ &lt;img className=&quot;avatar&quot; src=&quot;&#123;user.avatarUrl&#125;&quot; alt=&quot;&#123;user.name || &apos;User avatar&apos;&#125;&quot; /&gt;</div>
                  </div>
                </div>

                {/* Step 4: Sandbox Rescan */}
                <div className="bg-accent-green/10 p-3 rounded-xl border border-accent-green/30 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-accent-green font-medium">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                    <span>4. Sandbox Re-scan Proof</span>
                  </div>
                  <span className="font-mono text-[11px] text-accent-green font-bold">
                    Violation Resolved
                  </span>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};
