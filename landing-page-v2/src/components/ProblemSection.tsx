import React from 'react';
import { AlertTriangle, Clock, Layers, ArrowRightLeft } from 'lucide-react';

export const ProblemSection: React.FC = () => {
  return (
    <section id="problem" className="py-20 border-t border-border-subtle/50 relative">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-semibold uppercase tracking-wider text-accent-blue">
            The Accessibility Problem
          </div>
          <h2 className="font-heading text-3xl sm:text-4xl font-medium text-white tracking-tight">
            Developers don&apos;t struggle finding accessibility issues. <br />
            <span className="bg-gradient-to-r from-accent-blue to-accent-teal bg-clip-text text-transparent">
              They struggle fixing hundreds of noisy duplicates.
            </span>
          </h2>
          <p className="text-text-muted text-base">
            Traditional tools scan the DOM and output overwhelming reports. Fixing 400 violations manually one-by-one consumes entire engineering sprints.
          </p>
        </div>

        {/* Problem Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-bg-card p-6 rounded-2xl border border-border-subtle shadow-lg space-y-3 backdrop-blur-md">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="text-2xl font-bold font-heading text-white">400+ Violations</div>
            <p className="text-text-dim text-sm leading-relaxed">
              Scanner noise created by repeated UI components across dozens of pages.
            </p>
          </div>

          <div className="bg-bg-card p-6 rounded-2xl border border-border-subtle shadow-lg space-y-3 backdrop-blur-md">
            <div className="w-10 h-10 rounded-xl bg-yellow-500/10 border border-yellow-500/30 flex items-center justify-center text-yellow-400">
              <Clock className="w-5 h-5" />
            </div>
            <div className="text-2xl font-bold font-heading text-white">30+ Hours Wasted</div>
            <p className="text-text-dim text-sm leading-relaxed">
              Spent manually hunting source files and guessing which component rendered the bad DOM.
            </p>
          </div>

          <div className="bg-bg-card p-6 rounded-2xl border border-border-subtle shadow-lg space-y-3 backdrop-blur-md">
            <div className="w-10 h-10 rounded-xl bg-accent-blue/10 border border-accent-blue/30 flex items-center justify-center text-accent-blue">
              <Layers className="w-5 h-5" />
            </div>
            <div className="text-2xl font-bold font-heading text-white">90% Scanner Noise</div>
            <p className="text-text-dim text-sm leading-relaxed">
              Duplicates caused by a single un-labeled button or icon in a shared library.
            </p>
          </div>

          <div className="bg-bg-card p-6 rounded-2xl border border-border-subtle shadow-lg space-y-3 backdrop-blur-md">
            <div className="w-10 h-10 rounded-xl bg-accent-green/10 border border-accent-green/30 flex items-center justify-center text-accent-green">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div className="text-2xl font-bold font-heading text-white">1 Component Fix</div>
            <p className="text-text-dim text-sm leading-relaxed">
              AccessiFix clusters DOM violations back to the single source component.
            </p>
          </div>
        </div>

      </div>
    </section>
  );
};
