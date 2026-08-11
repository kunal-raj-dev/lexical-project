import React from 'react';
import { Search, Layers, FileCode2, Sparkles, CheckSquare, ShieldCheck } from 'lucide-react';

export const FeaturesSection: React.FC = () => {
  const features = [
    {
      icon: Search,
      title: "Playwright + Axe Detection",
      desc: "Executes industry-standard WCAG 2.2 accessibility rules against live deployed web pages.",
      tag: "Detection"
    },
    {
      icon: Layers,
      title: "Root-Cause DOM Clustering",
      desc: "Groups hundreds of repeated DOM element failures into isolated root-cause clusters.",
      tag: "Clustering"
    },
    {
      icon: FileCode2,
      title: "AST Source Intelligence",
      desc: "Node microservice uses TypeScript compiler AST to map DOM selectors to source file paths.",
      tag: "Source Mapping"
    },
    {
      icon: Sparkles,
      title: "Constrained AI Patching",
      desc: "Generates surgical unified diffs strictly scoped to accessibility fixes, rejecting destructive rewrites.",
      tag: "AI Engine"
    },
    {
      icon: CheckSquare,
      title: "Deterministic Validation",
      desc: "Runs syntax parsing, lint checks, and safety rules before any code is approved for sandbox trial.",
      tag: "Safety Check"
    },
    {
      icon: ShieldCheck,
      title: "Sandbox Re-scan Verification",
      desc: "Applies the patch in an isolated sandbox and re-scans the app to mathematically prove violation resolution.",
      tag: "Verification"
    }
  ];

  return (
    <section id="features" className="py-20 border-t border-border-subtle/50 relative">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-semibold uppercase tracking-wider text-accent-cyan">
            Core Engine Capabilities
          </div>
          <h2 className="font-heading text-3xl sm:text-4xl font-medium text-white tracking-tight">
            Engineered to Replace Manual Sprint Audits
          </h2>
          <p className="text-text-muted text-base">
            Every layer of AccessiFix is built for precision, predictability, and safety.
          </p>
        </div>

        {/* Feature Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div 
                key={idx}
                className="bg-bg-card p-6 rounded-2xl border border-border-subtle shadow-xl space-y-4 backdrop-blur-md hover:border-accent-blue/30 transition-all group"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-bg-darker border border-border-subtle flex items-center justify-center text-accent-blue group-hover:scale-110 transition-transform">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/5 border border-white/10 text-text-muted">
                    {item.tag}
                  </span>
                </div>

                <h3 className="font-heading text-lg font-medium text-white">
                  {item.title}
                </h3>

                <p className="text-text-dim text-sm leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
};
