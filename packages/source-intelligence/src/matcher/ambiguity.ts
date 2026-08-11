import { SourceCandidate, SourceMappingStatus } from '../contracts/index.js';

export function rankAndResolveAmbiguity(candidates: SourceCandidate[]): { status: SourceMappingStatus, topCandidates: SourceCandidate[] } {
  // Only valid matches
  const validCandidates = candidates.filter(c => c.score > 0);
  
  if (validCandidates.length === 0) {
    return { status: 'NOT_FOUND', topCandidates: [] };
  }

  // Sort descending by score
  validCandidates.sort((a, b) => b.score - a.score);
  
  if (validCandidates.length > 1) {
    const highestScore = validCandidates[0].score;
    const tiedCandidates = validCandidates.filter(c => c.score === highestScore);
    
    if (tiedCandidates.length > 1) {
      return { status: 'AMBIGUOUS', topCandidates: tiedCandidates };
    }
  }

  // Clear winner
  return { status: 'MATCHED', topCandidates: [validCandidates[0]] };
}
