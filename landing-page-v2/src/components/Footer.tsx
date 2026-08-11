import React from 'react';
import { ShieldCheck } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="py-12 border-t border-border-subtle bg-bg-darker text-text-dim text-xs">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
        
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-accent-teal to-accent-blue flex items-center justify-center text-white">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <span className="font-heading font-extrabold text-sm tracking-wider text-white uppercase">
            AccessiFix
          </span>
          <span className="text-text-muted">| Engineered Accessibility Remediation System</span>
        </div>

        <div className="flex items-center gap-6 text-text-muted">
          <span>Powered by Playwright &amp; Axe-Core</span>
          <span>WCAG 2.2 AA Verified</span>
        </div>

      </div>
    </footer>
  );
};
