// Simple in-memory rate limiter for the login endpoint (TODO 3.4). Tracks
// failed attempts per "ip:email" key; after too many failures within a
// window, further attempts are blocked for a lockout period.
//
// NOTE: this is in-memory and per-process. It's sufficient for a
// single-instance deployment (this app runs as one pm2 process — see
// deploy.sh) but will NOT share state across multiple server instances or
// survive a restart. If you scale to multiple instances, replace this with a
// shared store (Redis, Upstash, etc).

interface Attempt {
  failures: number;
  firstFailureAt: number;
  lockedUntil: number | null;
}

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILURES = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

const attempts = new Map<string, Attempt>();

// Periodically forget stale entries so this Map doesn't grow forever.
function sweep() {
  const now = Date.now();
  for (const [key, a] of attempts) {
    const expired = a.lockedUntil ? now > a.lockedUntil : now - a.firstFailureAt > WINDOW_MS;
    if (expired) attempts.delete(key);
  }
}

export function isLockedOut(key: string): { locked: boolean; retryAfterSeconds?: number } {
  const a = attempts.get(key);
  if (!a?.lockedUntil) return { locked: false };
  const now = Date.now();
  if (now < a.lockedUntil) {
    return { locked: true, retryAfterSeconds: Math.ceil((a.lockedUntil - now) / 1000) };
  }
  attempts.delete(key);
  return { locked: false };
}

export function recordFailure(key: string): void {
  sweep();
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || now - a.firstFailureAt > WINDOW_MS) {
    attempts.set(key, { failures: 1, firstFailureAt: now, lockedUntil: null });
    return;
  }
  a.failures += 1;
  if (a.failures >= MAX_FAILURES) {
    a.lockedUntil = now + LOCKOUT_MS;
  }
}

export function recordSuccess(key: string): void {
  attempts.delete(key);
}

// Best-effort client IP extraction behind a reverse proxy (nginx/pm2 setups
// commonly used for this app — see deploy.sh).
export function getClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}
