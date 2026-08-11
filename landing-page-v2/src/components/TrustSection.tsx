import React from 'react';
import { ShieldAlert, Lock, RotateCcw } from 'lucide-react';

export const TrustSection: React.FC = () => {
  const steps = [
    { label: "AI Proposes", detail: "Generates surgical candidate fix" },
    { label: "Constraints Restrict", detail: "Enforces patch boundary limits" },
    { label: "Validator Checks", detail: "Deterministic syntax parsing" },
    { label: "Sandbox Executes", detail: "Isolated trial run" },
    { label: "Axe Re-scans", detail: "Automated runtime re-audit" },
    { label: "VERIFIED FIX", detail: "Evidence report generated" },
  ];

  return (
    <section id="trust" className="py-20 border-t border-border-subtle/50 bg-bg-card-solid/40 relative">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="bg-gradient-to-b from-bg-card to-bg-darker p-8 sm:p-12 rounded-3xl border border-border-subtle shadow-2xl backdrop-blur-xl space-y-10">
          
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-blue/10 border border-accent-blue/30 text-xs font-semibold uppercase tracking-wider text-accent-blue">
              <ShieldAlert className="w-3.5 h-3.5" />
              Product Trust Architecture
            </div>

            <h2 className="font-heading text-3xl sm:text-4xl font-medium text-white tracking-tight">
              AI Proposes. Verification Decides.
            </h2>

            <p className="text-text-muted text-sm sm:text-base leading-relaxed">
              We never assume an LLM fix works just because code compiled. AccessiFix forces every patch through a multi-stage validation sandbox before declaring success.
            </p>
          </div>

          {/* Trust Flow Chain */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3 pt-4">
            {steps.map((s, idx) => (
              <div key={idx} className="bg-bg-card-solid p-4 rounded-xl border border-border-subtle text-center space-y-1.5 flex flex-col justify-center items-center">
                <div className="text-[10px] font-mono font-bold text-accent-teal uppercase tracking-wider">
                  Step 0{idx + 1}
                </div>
                <div className="text-xs font-semibold text-white">
                  {s.label}
                </div>
                <div className="text-[11px] text-text-dim leading-snug">
                  {s.detail}
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Callout */}
          <div className="pt-6 border-t border-border-subtle/50 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-text-muted">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-accent-green" />
              <span>Zero-hallucination guarantee via deterministic execution</span>
            </div>
            <div className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-accent-blue" />
              <span>Full evidence chain preserved in RemediationReport JSON</span>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
};
