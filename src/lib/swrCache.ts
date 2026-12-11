import useSWR, { SWRConfig, useSWRConfig, mutate } from 'swr';
import type { SWRConfiguration } from 'swr';

/**
 * Shared SWR defaults tuned to minimize Supabase egress:
 * - No automatic focus/reconnect refetches (prevents duplicate downloads on mobile tab switches)
 * - 60s request deduplication window across components sharing the same key
 * - Single retry on transient network error
 */
export const GROBAX_SWR_CONFIG: SWRConfiguration = {
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  revalidateIfStale: true,
  dedupingInterval: 60_000,
  focusThrottleInterval: 60_000,
  errorRetryCount: 1,
  shouldRetryOnError: false,
  keepPreviousData: true,
};

export async function grobaxFetchJson<T = any>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    throw new Error(`Request failed (${res.status}) for ${url}`);
  }
  return res.json() as Promise<T>;
}

export { useSWR, SWRConfig, useSWRConfig, mutate };
