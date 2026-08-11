import React, { useState } from 'react';
import type { GitHubConnectionStatus } from '../types/github';
import { GitHubService } from '../services/github';
import { CheckCircle2, AlertCircle, LogOut, Loader2 } from 'lucide-react';
import { GitHubIcon } from './GitHubIcon';

interface GitHubConnectCardProps {
  status: GitHubConnectionStatus | null;
  isLoading: boolean;
  onStatusChange: (status: GitHubConnectionStatus) => void;
}

export const GitHubConnectCard: React.FC<GitHubConnectCardProps> = ({
  status,
  isLoading,
  onStatusChange,
}) => {
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleConnect = () => {
    setActionError(null);
    GitHubService.startAuthorization();
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    setActionError(null);
    try {
      await GitHubService.disconnect();
      onStatusChange({ connected: false });
    } catch (err: any) {
      console.error('Failed to disconnect GitHub:', err);
      setActionError(err.response?.data?.message || 'Failed to disconnect GitHub account.');
    } finally {
      setIsDisconnecting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-bg-card p-4 rounded-2xl border border-border-subtle backdrop-blur-md flex items-center justify-between shadow-lg mb-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-bg-darker border border-border-subtle flex items-center justify-center">
            <GitHubIcon className="w-5 h-5 text-text-muted animate-pulse" />
          </div>
          <div>
            <div className="h-4 w-28 bg-white/10 rounded animate-pulse mb-1"></div>
            <div className="h-3 w-40 bg-white/5 rounded animate-pulse"></div>
          </div>
        </div>
        <Loader2 className="w-5 h-5 text-accent-blue animate-spin" />
      </div>
    );
  }

  const isConnected = status?.connected === true;

  return (
    <div className="bg-bg-card p-5 rounded-2xl border border-border-subtle backdrop-blur-md shadow-lg mb-8 transition-all">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 border ${
            isConnected
              ? 'bg-accent-green/10 border-accent-green/30 text-accent-green'
              : 'bg-white/5 border-white/10 text-white'
          }`}>
            <GitHubIcon className="w-5 h-5" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-heading font-medium text-white text-base">GitHub Integration</h3>
              {isConnected ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-full bg-accent-green/10 text-accent-green border border-accent-green/30">
                  <CheckCircle2 className="w-3 h-3" /> Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-text-muted border border-border-subtle">
                  Not Connected
                </span>
              )}
            </div>

            <p className="text-xs text-text-muted mt-0.5">
              {isConnected ? (
                <>
                  Authenticated as <strong className="text-text-main font-medium">@{status.account_login || 'user'}</strong>. Ready to publish verified fixes.
                </>
              ) : (
                'Connect GitHub to create automated Pull Requests for verified fixes.'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-center">
          {isConnected ? (
            <button
              onClick={handleDisconnect}
              disabled={isDisconnecting}
              className="inline-flex items-center gap-2 text-xs font-mono text-text-muted hover:text-accent-red transition-colors py-2 px-3.5 rounded-xl bg-white/5 border border-border-subtle hover:border-accent-red/30 disabled:opacity-50"
              aria-label="Disconnect GitHub Account"
            >
              {isDisconnecting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              <span>Disconnect</span>
            </button>
          ) : (
            <button
              onClick={handleConnect}
              className="inline-flex items-center gap-2 text-xs font-medium text-white py-2 px-4 rounded-xl bg-accent-blue/20 border border-accent-blue/40 hover:bg-accent-blue/30 hover:border-accent-blue/60 transition-all shadow-[0_0_12px_rgba(56,189,248,0.15)]"
              aria-label="Connect GitHub Account"
            >
              <GitHubIcon className="w-3.5 h-3.5" />
              <span>Connect GitHub</span>
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div className="mt-3.5 p-3 bg-red-900/20 border border-red-500/30 rounded-xl flex items-center gap-2 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 text-accent-red flex-shrink-0" />
          <span>{actionError}</span>
        </div>
      )}
    </div>
  );
};
