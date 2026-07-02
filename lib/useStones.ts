'use client';

import { useEffect, useState } from 'react';
import type { Stone } from '@/data/stones';

interface UseStonesResult {
  stones: Stone[];
  loading: boolean;
  error: boolean;
  retry: () => void;
}

// Fetches the full published catalogue from GET /api/stones. Used by every
// public page that previously imported the static STONES array (Home,
// Collection, Palette) so they render live data from the database instead.
export function useStones(): UseStonesResult {
  const [stones, setStones] = useState<Stone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError(false);
    fetch('/api/stones')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((rows: Stone[]) => {
        if (ignore) return;
        // The public site only ever shows published stones — drafts stay
        // hidden until an editor flips them live from the admin catalogue.
        setStones(rows.filter((s) => s.status !== 'draft'));
      })
      .catch(() => {
        if (!ignore) setError(true);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [reloadKey]);

  return { stones, loading, error, retry: () => setReloadKey((k) => k + 1) };
}

interface UseStoneResult {
  stone: Stone | null;
  loading: boolean;
  error: boolean;
  notFound: boolean;
  retry: () => void;
}

// Fetches a single stone by slug from GET /api/stones/:id. Used by the
// product detail page.
export function useStone(id: string): UseStoneResult {
  const [stone, setStone] = useState<Stone | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError(false);
    setNotFound(false);
    fetch(`/api/stones/${encodeURIComponent(id)}`)
      .then((r) => {
        if (r.status === 404) {
          if (!ignore) setNotFound(true);
          return null;
        }
        return r.ok ? r.json() : Promise.reject(r.status);
      })
      .then((row: Stone | null) => {
        if (ignore || !row) return;
        // Same policy as useStones(): drafts aren't public yet. A visitor
        // guessing/bookmarking an unpublished slug shouldn't be able to
        // preview it — treat it the same as a 404.
        if (row.status === 'draft') {
          setNotFound(true);
          return;
        }
        setStone(row);
      })
      .catch(() => {
        if (!ignore) setError(true);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [id, reloadKey]);

  return { stone, loading, error, notFound, retry: () => setReloadKey((k) => k + 1) };
}
