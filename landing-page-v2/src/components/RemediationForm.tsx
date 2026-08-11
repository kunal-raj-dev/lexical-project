import React, { useState } from 'react';
import type { RunWorkflowRequest } from '../services/api';

interface RemediationFormProps {
  onSubmit: (request: RunWorkflowRequest) => void;
  isLoading: boolean;
}

export const RemediationForm: React.FC<RemediationFormProps> = ({ onSubmit, isLoading }) => {
  const [repoUrl, setRepoUrl] = useState('https://github.com/test/repo');
  const [commitSha, setCommitSha] = useState('main');
  const [ruleId, setRuleId] = useState('image-alt');
  const [selector, setSelector] = useState('img');
  const [description, setDescription] = useState('Missing alternative text');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const request: RunWorkflowRequest = {
      repository_url: repoUrl,
      commit_sha: commitSha,
      finding: {
        source: 'axe',
        category: 'accessibility',
        rule_id: ruleId,
        title: ruleId,
        description,
        severity: 'critical',
        selectors: [selector],
      }
    };
    onSubmit(request);
  };

  return (
    <div className="bg-bg-card p-8 rounded-2xl border border-border-subtle mb-10 shadow-xl backdrop-blur-md">
      <h2 className="text-xl font-medium mb-6 text-white">New Remediation Scan</h2>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-text-muted mb-2" htmlFor="repoUrl">Repository URL</label>
            <input 
              id="repoUrl"
              type="text" 
              value={repoUrl} 
              onChange={(e) => setRepoUrl(e.target.value)}
              className="w-full p-3 glass-input text-sm"
              required
              disabled={isLoading}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-muted mb-2" htmlFor="commitSha">Commit SHA</label>
            <input 
              id="commitSha"
              type="text" 
              value={commitSha} 
              onChange={(e) => setCommitSha(e.target.value)}
              className="w-full p-3 glass-input text-sm"
              required
              disabled={isLoading}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-muted mb-2" htmlFor="ruleId">Rule ID (e.g. image-alt)</label>
            <input 
              id="ruleId"
              type="text" 
              value={ruleId} 
              onChange={(e) => setRuleId(e.target.value)}
              className="w-full p-3 glass-input text-sm"
              required
              disabled={isLoading}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text-muted mb-2" htmlFor="selector">Target Selector</label>
            <input 
              id="selector"
              type="text" 
              value={selector} 
              onChange={(e) => setSelector(e.target.value)}
              className="w-full p-3 glass-input text-sm"
              required
              disabled={isLoading}
            />
          </div>
          <div className="md:col-span-2">
             <label className="block text-sm font-medium text-text-muted mb-2" htmlFor="description">Finding Description</label>
            <input 
              id="description"
              type="text" 
              value={description} 
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 glass-input text-sm"
              required
              disabled={isLoading}
            />
          </div>
        </div>
        <button 
          type="submit" 
          disabled={isLoading}
          className="btn-neon w-full md:w-auto mt-4"
        >
          {isLoading ? 'Running Remediation...' : 'Start Remediation'}
        </button>
      </form>
    </div>
  );
};
