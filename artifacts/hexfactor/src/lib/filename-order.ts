export interface FilenameOrderable {
  name: string;
}

interface ParsedName {
  prefix: string;
  suffix: string;
  num: number;
}

const NUMERIC_RE = /^(.*?)(\d+)([^\d]*)$/;

function parseName(name: string): ParsedName | null {
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  const m = base.match(NUMERIC_RE);
  if (!m) return null;
  const [, prefix, digits, tail] = m;
  const n = parseInt(digits, 10);
  if (!Number.isFinite(n)) return null;
  return { prefix, suffix: tail + ext, num: n };
}

/**
 * Given a list of items with `name`, detect whether ≥2 share a common
 * prefix + suffix wrapping a parseable integer. If so, return the items
 * sorted by that integer (with non-matching items left in original order
 * after the matching ones). Otherwise return the original order untouched.
 */
export function sortByDetectedNumericOrder<T extends FilenameOrderable>(items: T[]): T[] {
  if (items.length < 2) return items.slice();

  const parsed = items.map((it) => ({ it, p: parseName(it.name) }));

  const groups = new Map<string, { it: T; num: number; idx: number }[]>();
  parsed.forEach(({ it, p }, idx) => {
    if (!p) return;
    const key = `${p.prefix}\u0000${p.suffix}`;
    const arr = groups.get(key) ?? [];
    arr.push({ it, num: p.num, idx });
    groups.set(key, arr);
  });

  let bestKey: string | null = null;
  let bestSize = 1;
  for (const [k, arr] of groups) {
    if (arr.length >= 2 && arr.length > bestSize) {
      bestKey = k;
      bestSize = arr.length;
    }
  }
  if (!bestKey) return items.slice();

  const matched = groups.get(bestKey)!;
  const matchedIdxs = new Set(matched.map((m) => m.idx));
  const sortedMatched = matched.slice().sort((a, b) => a.num - b.num).map((m) => m.it);
  const rest = items.filter((_, i) => !matchedIdxs.has(i));
  return [...sortedMatched, ...rest];
}
