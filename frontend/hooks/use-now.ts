'use client';

import { useEffect, useState } from 'react';

/**
 * Returns a Date that ticks on an interval so time-derived UI
 * (countdowns, progress) updates automatically. Defaults to every minute
 * since countdowns resolve to minutes at their finest unit.
 */
export function useNow(intervalMs = 1_000): Date {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}
