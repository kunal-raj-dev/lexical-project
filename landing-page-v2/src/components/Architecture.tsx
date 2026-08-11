import React from 'react';
import { Globe, Layers, FileCode2, Sparkles, CheckCircle2, Play, ArrowRight } from 'lucide-react';

export const Architecture: React.FC = () => {
  const steps = [
    {
      icon: Globe,
      color: "text-accent-blue",
      bg: "bg-accent-blue/10 border-accent-blue/30",
      num: "01",
      title: "Target Website & Repo",
      desc: "Live site URL scanned via Playwright crawler and Axe-core."
    },
    {
      icon: Layers,
      color: "text-accent-teal",
      bg: "bg-accent-teal/10 border-accent-teal/30",
      num: "02",
      title: "Root-Cause Clustering",
      desc: "Groups duplicate DOM violations into unified issue clusters."
    },
    {
      icon: FileCode2,
      color: "text-accent-cyan",
      bg: "bg-accent-cyan/10 border-accent-cyan/30",
      num: "03",
      title: "AST Source Intelligence",
      desc: "Node service maps runtime DOM elements to exact source lines."
    },
    {
      icon: Sparkles,
      color: "text-yellow-400",
      bg: "bg-yellow-400/10 border-yellow-400/30",
      num: "04",
      title: "Constrained AI Patch",
      desc: "Generates surgical unified code diff within safety bounds."
    },
    {
      icon: CheckCircle2,
      color: "text-accent-green",
      bg: "bg-accent-green/10 border-accent-green/30",
      num: "05",
      title: "Sandbox & Re-scan Proof",
      desc: "Executes patch in isolated sandbox and re-scans for proof."
    }
  ];

  return (
    <section id="architecture" className="py-20 border-t border-border-subtle/50 bg-bg-card-solid/50 relative">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-semibold uppercase tracking-wider text-accent-teal">
            Proven Pipeline
          </div>
          <h2 className="font-heading text-3xl sm:text-4xl font-medium text-white tracking-tight">
            How AccessiFix Processes Data End-to-End
          </h2>
          <p className="text-text-muted text-base">
            From runtime DOM inspection to source code AST mapping and sandbox re-scan verification.
          </p>
        </div>

        {/* Pipeline Stepper */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div 
                key={idx} 
                className="bg-bg-card p-5 rounded-2xl border border-border-subtle shadow-xl space-y-4 backdrop-blur-md relative group hover:border-accent-blue/40 transition-all flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-text-dim">{step.num}</span>
                    <div className={`w-8 h-8 rounded-lg border ${step.bg} flex items-center justify-center ${step.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>

                  <h3 className="font-heading font-medium text-white text-base leading-snug">
                    {step.title}
                  </h3>

                  <p className="text-text-muted text-xs leading-relaxed">
                    {step.desc}
                  </p>
                </div>

                {idx < steps.length - 1 && (
                  <div className="hidden md:block absolute -right-3 top-1/2 -translate-y-1/2 z-20 text-border-subtle">
                    <ArrowRight className="w-5 h-5 text-text-dim" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Technical Architecture Highlight Box */}
        <div className="mt-12 bg-bg-card p-6 sm:p-8 rounded-2xl border border-border-subtle shadow-2xl backdrop-blur-xl flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-accent-green font-mono text-xs uppercase tracking-wider font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              Master Orchestrator
            </div>
            <h4 className="text-lg font-medium text-white">Deterministic &amp; Evidence-Based</h4>
            <p className="text-text-muted text-sm max-w-xl">
              AccessiFix never declares a fix complete based on LLM confidence alone. The system executes the candidate patch in a sandbox environment and verifies it with a live re-scan.
            </p>
          </div>

          <div className="flex-shrink-0">
            <div className="px-4 py-2 rounded-xl bg-bg-darker border border-border-subtle font-mono text-xs text-accent-blue flex items-center gap-2">
              <Play className="w-3.5 h-3.5 fill-accent-blue" />
              POST /api/v1/remediations/workflow
            </div>
          </div>
        </div>

      </div>
    </section>
  );
};
