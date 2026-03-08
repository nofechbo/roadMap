/**
 * Local daily quota tracker — POC only.
 *
 * This module exists solely because the POC uses Valhalla via RapidAPI's free
 * tier, which has strict daily call limits. It counts calls in localStorage so
 * we don't accidentally exhaust the quota during development.
 *
 * When running our own Valhalla instance (no external rate limits),
 * this entire file can be deleted and all calls to
 * `quotaTryConsume` removed from valhalla.ts.
 */

type QuotaKey = "locate" | "route";

type QuotaState = {
  date: string; // YYYY-MM-DD — counters reset each calendar day
  locate: number;
  route: number;
};

const STORAGE_KEY = "valhallaQuota";

// Adjust these to match the actual RapidAPI plan limits.
const LIMITS: Record<QuotaKey, number> = {
  locate: 15,
  route: 90,
};

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function load(): QuotaState {
  const raw = localStorage.getItem(STORAGE_KEY);
  const today = todayStr();
  if (!raw) return { date: today, locate: 0, route: 0 };

  try {
    const parsed = JSON.parse(raw) as Partial<QuotaState>;
    // If the stored date is not today, reset all counters.
    if (parsed.date !== today) return { date: today, locate: 0, route: 0 };
    return {
      date: today,
      locate: Number(parsed.locate ?? 0),
      route: Number(parsed.route ?? 0),
    };
  } catch (e) {
    console.warn("Failed to parse quota state from localStorage:", e);
    return { date: today, locate: 0, route: 0 };
  }
}

function save(state: QuotaState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/**
 * Attempts to consume one unit of the given quota.
 * Returns `true` if the call is allowed (limit not yet reached),
 * or `false` if the daily limit has been exhausted.
 */
export function quotaTryConsume(kind: QuotaKey): boolean {
  const state = load();
  if (state[kind] >= LIMITS[kind]) return false;
  state[kind] += 1;
  save(state);
  return true;
}
