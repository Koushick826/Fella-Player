/**
 * LRC lyrics parser.
 *
 * Converts [mm:ss.xx] tagged lines into timed segments, supports a manual
 * offset_ms applied to every timestamp, and returns the highlight index for a
 * given currentTime (seconds).
 *
 * Example LRC:
 *   [00:12.34]First line of lyrics
 *   [00:15.67]Second line
 */

export interface LrcLine {
  startMs: number;
  endMs: number;
  text: string;
}

export interface LrcResult {
  lines: LrcLine[];
  durationMs: number;
}

/**
 * Parse LRC text into timed line segments.
 */
export function parseLrc(text: string, offsetMs = 0): LrcResult {
  const lines: LrcLine[] = [];
  const rawLines = text.split('\n');

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    // Match one or more [mm:ss.xx] tags followed by text
    const tagRegex = /\[(\d+):(\d+(?:\.\d+)?)\]/g;
    let match: RegExpExecArray | null;
    const tags: number[] = [];
    let textPart = raw;

    while ((match = tagRegex.exec(raw)) !== null) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseFloat(match[2]);
      tags.push(minutes * 60 * 1000 + seconds * 1000 + offsetMs);
      // Remove this tag occurrence from the text part
      textPart = textPart.replace(match[0], '');
    }

    if (tags.length === 0) continue; // no timestamp → skip (metadata lines like [ar:])

    const startMs = Math.min(...tags);
    // End time = start of next line, or a default 4s if last
    const nextLine = rawLines[i + 1];
    let endMs = startMs + 4000;
    if (nextLine) {
      const nextMatch = /\[(\d+):(\d+(?:\.\d+)?)\]/g.exec(nextLine);
      if (nextMatch) {
        const nMinutes = parseInt(nextMatch[1], 10);
        const nSeconds = parseFloat(nextMatch[2]);
        endMs = nMinutes * 60 * 1000 + nSeconds * 1000 + offsetMs;
      }
    }

    lines.push({ startMs, endMs: Math.max(endMs, startMs + 100), text: textPart.trim() });
  }

  // Sort by start time
  lines.sort((a, b) => a.startMs - b.startMs);

  const durationMs = lines.length > 0 ? lines[lines.length - 1].endMs : 0;
  return { lines, durationMs };
}

/**
 * Get the index of the line that should be highlighted at currentTimeSec.
 * Returns -1 if no line is active.
 */
export function getHighlightIndex(lines: LrcLine[], currentTimeSec: number, offsetMs = 0): number {
  const currentMs = currentTimeSec * 1000 + offsetMs;
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startMs <= currentMs && currentMs < lines[i].endMs) {
      active = i;
      break;
    }
  }
  return active;
}

/**
 * Get the line text active at currentTimeSec (for simple display).
 */
export function getCurrentLine(lines: LrcLine[], currentTimeSec: number, offsetMs = 0): string | null {
  const idx = getHighlightIndex(lines, currentTimeSec, offsetMs);
  return idx >= 0 ? lines[idx].text : null;
}

[executed on device: Koushick (2c3aa141-5f0d-4571-b1f9-2594b0e83db6)]