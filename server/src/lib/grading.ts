/**
 * Answer checking for every question type. Stored formats (questions.correct_answer):
 *  - mcq / logic : index of the correct option, e.g. "1"
 *  - numeric     : a number, e.g. "450" (small tolerance for decimals)
 *  - fill/output : accepted answers separated by "||", compared ignoring case and extra spaces
 *  - match       : "pairs" — options are stored as "left => right" in the correct pairing
 */
export type QType = 'mcq' | 'numeric' | 'fill' | 'match' | 'output' | 'logic';

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

export function splitPair(option: string): [string, string] {
  const i = option.indexOf('=>');
  return [option.slice(0, i).trim(), option.slice(i + 2).trim()];
}

export function isCorrect(type: QType, stored: string, options: string[], answer: unknown): boolean {
  switch (type) {
    case 'mcq':
    case 'logic':
      return String(answer) === stored;
    case 'numeric': {
      const a = Number(String(answer).replace(/[,₹\s%]/g, ''));
      const b = Number(stored);
      return Number.isFinite(a) && Math.abs(a - b) <= Math.max(1e-6, Math.abs(b) * 1e-4);
    }
    case 'fill':
    case 'output':
      if (typeof answer !== 'string') return false;
      return stored.split('||').some((alt) => norm(alt) === norm(answer));
    case 'match': {
      if (!Array.isArray(answer) || answer.length !== options.length) return false;
      return options.every((o, i) => norm(String(answer[i])) === norm(splitPair(o)[1]));
    }
  }
}

/** Human-readable correct answer shown after submission. */
export function displayAnswer(type: QType, stored: string, options: string[]): string {
  if (type === 'mcq' || type === 'logic') return options[Number(stored)] ?? stored;
  if (type === 'match') return options.map((o) => splitPair(o).join(' → ')).join('; ');
  return stored.split('||')[0];
}

/** Deterministic shuffle (by question id) so the right-hand column order is stable per question. */
export function seededShuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed * 9301 + 49297;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
