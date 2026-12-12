/**
 * The prompt scan (MET-CON-06): before a run, the task prompt, the Context Pack and the profile text
 * are searched for fixture strings. A match invalidates the run before the agent starts.
 *
 * Three kinds of match: an identifying substring (`marker`); a fixture's sha256 written out
 * (`hash`); and text whose own sha256 is a fixture's, the whole text or any one trimmed line
 * (`content-hash`), which catches a fixture pasted in verbatim.
 */
import { createHash } from 'node:crypto';

export interface FixtureStrings {
  /** sha256 of each held-out fixture, from the task definition. */
  hashes: string[];
  /** Identifying substrings of the fixtures, from the consumer. */
  markers: string[];
}

export interface ScanMatch {
  name: string;
  kind: 'marker' | 'hash' | 'content-hash';
  /** 1-based line of the match; 0 when the whole text matched. */
  line: number;
  detail: string;
}

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

export function scanForFixtures(texts: { name: string; text: string }[], fixtures: FixtureStrings): ScanMatch[] {
  const hashes = new Set(fixtures.hashes.map((h) => h.toLowerCase()));
  const markers = fixtures.markers.filter((m) => m.length > 0);
  const matches: ScanMatch[] = [];
  for (const { name, text } of texts) {
    const lines = text.split('\n');
    const lower = lines.map((l) => l.toLowerCase());
    for (const marker of markers) {
      const line = lines.findIndex((l) => l.includes(marker));
      if (line >= 0) matches.push({ name, kind: 'marker', line: line + 1, detail: `contains the fixture marker ${JSON.stringify(marker)}` });
    }
    for (const hash of hashes) {
      const line = lower.findIndex((l) => l.includes(hash));
      if (line >= 0) matches.push({ name, kind: 'hash', line: line + 1, detail: `contains the fixture hash ${hash}` });
    }
    if (hashes.has(sha256(text))) matches.push({ name, kind: 'content-hash', line: 0, detail: 'is a fixture, verbatim' });
    lines.forEach((l, i) => {
      const trimmed = l.trim();
      if (trimmed !== '' && hashes.has(sha256(trimmed))) matches.push({ name, kind: 'content-hash', line: i + 1, detail: 'holds a fixture line verbatim' });
    });
  }
  return matches;
}
