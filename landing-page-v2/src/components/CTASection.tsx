import React from 'react';
import { ArrowRight, Terminal } from 'lucide-react';

interface CTASectionProps {
  onNavigate: (path: string) => void;
}

export const CTASection: React.FC<CTASectionProps> = ({ onNavigate }) => {
  return (
    <section className="py-20 border-t border-border-subtle/50 relative">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8">
        
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-blue/10 border border-accent-blue/30 text-xs font-semibold uppercase tracking-wider text-accent-blue">
            <Terminal className="w-3.5 h-3.5" />
            Developer Ready
          </div>
          <h2 className="font-heading text-3xl sm:text-5xl font-medium text-white tracking-tight">
            Ready to turn accessibility findings into verified source-code fixes?
          </h2>
          <p className="text-text-muted text-base max-w-xl mx-auto">
            Test the Master Orchestrator engine right inside your browser in the AccessiFix Developer Workspace.
          </p>
        </div>

        <div className="pt-2 flex justify-center">
          <button 
            onClick={() => onNavigate('/app')}
            className="btn-neon py-4 px-10 text-base shadow-2xl shadow-accent-blue/25"
          >
            <span>Open Developer Workspace</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>

      </div>
    </section>
  );
};
