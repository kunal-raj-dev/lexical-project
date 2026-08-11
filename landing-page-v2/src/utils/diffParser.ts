export type DiffLineType = 'addition' | 'deletion' | 'context' | 'header';

export interface DiffLine {
  type: DiffLineType;
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

export interface SideBySidePair {
  left?: DiffLine;
  right?: DiffLine;
}

export interface DiffHunk {
  header: string;
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  lines: DiffLine[];
  sideBySidePairs: SideBySidePair[];
}

export interface ParsedDiff {
  oldFileName?: string;
  newFileName?: string;
  hunks: DiffHunk[];
  stats: {
    additions: number;
    deletions: number;
    totalLines: number;
  };
  isMalformed?: boolean;
}

const HUNK_HEADER_REGEX = /^@@\s+-(\d+)(?:,(\d+))?\s+\+(\d+)(?:,(\d+))?\s+@@(?: *(.*))?$/;

/**
 * Parses unified diff text into structured hunks, lines, and side-by-side alignment pairs.
 */
export function parseUnifiedDiff(rawDiff: string | undefined | null): ParsedDiff {
  if (!rawDiff || typeof rawDiff !== 'string' || !rawDiff.trim()) {
    return {
      hunks: [],
      stats: { additions: 0, deletions: 0, totalLines: 0 },
      isMalformed: false,
    };
  }

  const lines = rawDiff.split(/\r?\n/);
  const hunks: DiffHunk[] = [];
  let currentHunk: DiffHunk | null = null;
  let oldFileName: string | undefined;
  let newFileName: string | undefined;

  let currentOldLine = 0;
  let currentNewLine = 0;
  let additions = 0;
  let deletions = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check for file header lines (--- a/file or +++ b/file)
    if (line.startsWith('--- ')) {
      oldFileName = line.slice(4).replace(/^[ab]\//, '').trim();
      continue;
    }
    if (line.startsWith('+++ ')) {
      newFileName = line.slice(4).replace(/^[ab]\//, '').trim();
      continue;
    }

    // Check for hunk header (@@ -start,count +start,count @@)
    const hunkMatch = line.match(HUNK_HEADER_REGEX);
    if (hunkMatch) {
      if (currentHunk) {
        currentHunk.sideBySidePairs = buildSideBySidePairs(currentHunk.lines);
        hunks.push(currentHunk);
      }

      const oldStart = parseInt(hunkMatch[1], 10);
      const oldCount = hunkMatch[2] !== undefined ? parseInt(hunkMatch[2], 10) : 1;
      const newStart = parseInt(hunkMatch[3], 10);
      const newCount = hunkMatch[4] !== undefined ? parseInt(hunkMatch[4], 10) : 1;

      currentOldLine = oldStart;
      currentNewLine = newStart;

      currentHunk = {
        header: line,
        oldStart,
        oldCount,
        newStart,
        newCount,
        lines: [],
        sideBySidePairs: [],
      };
      continue;
    }

    if (!currentHunk) {
      // If we haven't encountered a hunk header yet, ignore or treat as metadata
      continue;
    }

    // Process line within current hunk
    if (line.startsWith('+')) {
      additions++;
      currentHunk.lines.push({
        type: 'addition',
        content: line.slice(1),
        newLineNumber: currentNewLine++,
      });
    } else if (line.startsWith('-')) {
      deletions++;
      currentHunk.lines.push({
        type: 'deletion',
        content: line.slice(1),
        oldLineNumber: currentOldLine++,
      });
    } else if (line.startsWith(' ') || line === '') {
      currentHunk.lines.push({
        type: 'context',
        content: line.startsWith(' ') ? line.slice(1) : line,
        oldLineNumber: currentOldLine++,
        newLineNumber: currentNewLine++,
      });
    } else if (line.startsWith('\\')) {
      // e.g. "\ No newline at end of file"
      continue;
    } else {
      // Unrecognized line format inside hunk
      currentHunk.lines.push({
        type: 'context',
        content: line,
        oldLineNumber: currentOldLine++,
        newLineNumber: currentNewLine++,
      });
    }
  }

  if (currentHunk) {
    currentHunk.sideBySidePairs = buildSideBySidePairs(currentHunk.lines);
    hunks.push(currentHunk);
  }

  return {
    oldFileName,
    newFileName,
    hunks,
    stats: {
      additions,
      deletions,
      totalLines: additions + deletions,
    },
    isMalformed: hunks.length === 0 && rawDiff.trim().length > 0,
  };
}

/**
 * Align lines into side-by-side left (deletion/context) and right (addition/context) pairs.
 */
function buildSideBySidePairs(lines: DiffLine[]): SideBySidePair[] {
  const pairs: SideBySidePair[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.type === 'context') {
      pairs.push({
        left: line,
        right: line,
      });
      i++;
    } else if (line.type === 'deletion' || line.type === 'addition') {
      // Gather consecutive block of deletions followed by additions
      const delBlock: DiffLine[] = [];
      const addBlock: DiffLine[] = [];

      while (i < lines.length && lines[i].type === 'deletion') {
        delBlock.push(lines[i]);
        i++;
      }
      while (i < lines.length && lines[i].type === 'addition') {
        addBlock.push(lines[i]);
        i++;
      }

      const maxLen = Math.max(delBlock.length, addBlock.length);
      for (let j = 0; j < maxLen; j++) {
        pairs.push({
          left: j < delBlock.length ? delBlock[j] : undefined,
          right: j < addBlock.length ? addBlock[j] : undefined,
        });
      }
    } else {
      i++;
    }
  }

  return pairs;
}
