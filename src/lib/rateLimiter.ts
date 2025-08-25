
type Entry = { ts: number };
const MAP = new Map<string, Entry[]>();

export function checkLimit(key: string, limit = 5, windowMs = 60_000) {
  const now = Date.now();
  const arr = MAP.get(key) || [];
  // keep only entries in window
  const recent = arr.filter(e => now - e.ts <= windowMs);
  recent.push({ ts: now });
  MAP.set(key, recent);
  const allowed = recent.length <= limit;
  return { allowed, remaining: Math.max(0, limit - recent.length), count: recent.length };
}
