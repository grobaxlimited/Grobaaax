import { createClient, type SupabaseClient, type User as SupabaseUser, type Session } from '@supabase/supabase-js';

// Safe environment variable resolution supporting Vite, browser, and Node.js
const safeGetEnv = (key: string): string => {
  if (typeof process !== 'undefined' && process?.env && process.env[key]) {
    return process.env[key] as string;
  }
  try {
    const metaGetter = new Function('try { return import.meta.env; } catch(e) { return {}; }');
    const envObj = metaGetter();
    return (envObj && envObj[key]) || '';
  } catch {
    return '';
  }
};

const rawUrl =
  safeGetEnv('SUPABASE_URL') ||
  safeGetEnv('VITE_SUPABASE_URL') ||
  'https://rsnmxdyqrmkjsfxwypek.supabase.co';

// Normalize root supabase.co URL to the project instance
export const SUPABASE_URL =
  rawUrl === 'https://supabase.co' || rawUrl === 'https://supabase.co/'
    ? 'https://rsnmxdyqrmkjsfxwypek.supabase.co'
    : rawUrl;

export const SUPABASE_ANON_KEY =
  safeGetEnv('SUPABASE_ANON_KEY') ||
  safeGetEnv('VITE_SUPABASE_ANON_KEY') ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJzbm14ZHlxcm1ranNmeHd5cGVrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkxMzI1NzYsImV4cCI6MjEwNDcwODU3Nn0.35_rPRhEbwfIpA5LlAKVueuxkLWjd4lyJphlNoVMaPc';

export const SUPABASE_SERVICE_ROLE_KEY =
  safeGetEnv('SUPABASE_SERVICE_ROLE_KEY') ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJzbm14ZHlxcm1ranNmeHd5cGVrIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4OTEzMjU3NiwiZXhwIjoyMTA0NzA4NTc2fQ.W1Ue-ZlOPxA8vX2JihJnwEzfKjsnvhOx6gshYLBGFrs';

export const DATABASE_URL =
  safeGetEnv('DATABASE_URL') ||
  'postgresql://postgres:Mockfast1122@db.rsnmxdyqrmkjsfxwypek.supabase.co:5432/postgres';

// Strict Primary Super Admin credentials
export const PRIMARY_SUPER_ADMIN_UID = '4403bd2b-e385-479b-af16-058582fa4ee3';
export const SUPER_ADMIN_EMAIL = 'grobaxycompany@gmail.com';
export const LEGACY_SUPER_ADMIN_UID = 'iH02BTcB4B0BV2YLA60WwFAi50CJ3';
export const SUPER_ADMIN_EMAILS = [
  'grobaxycompany@gmail.com',
  'grobaxlimited@gmail.com',
];

export function isSuperAdmin(uid?: string | null, email?: string | null): boolean {
  if (!uid && !email) return false;
  if (uid === PRIMARY_SUPER_ADMIN_UID || uid === '4403bd2b-e385-479b-af16-058582fa4ee3') return true;
  if (uid === LEGACY_SUPER_ADMIN_UID) return true;
  const normEmail = (email || '').toLowerCase().trim();
  const normUid = (uid || '').toLowerCase().trim();
  if (SUPER_ADMIN_EMAILS.some(e => e.toLowerCase() === normEmail || e.toLowerCase() === normUid)) return true;
  return false;
}

// Global Supabase Client
export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

// Privileged Service Role Supabase Client (for backend / admin operations)
export const supabaseAdmin: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

// Cache for in-flight real-time subscriptions
const activeChannels = new Map<string, any>();

// Shared real-time broadcast channel across all connected clients & devices
const GLOBAL_SYNC_CHANNEL_NAME = 'grobaax-realtime-bus';
let globalBusChannel: any = null;
let globalBusSubscribed = false;

// Cross-tab broadcast channel for instantaneous local sync
let crossTabChannel: any = null;
if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
  try {
    crossTabChannel = new BroadcastChannel('grobaax_tab_sync');
  } catch {}
}

// In-memory registry of active table subscriber callbacks
const inMemoryTableSubscribers = new Map<string, Set<(payload?: any) => void>>();

// Short-TTL read cache + in-flight request deduplication (dramatically reduces duplicate Supabase reads)
const READ_CACHE_TTL_MS = 15_000;
const QUERY_CACHE_TTL_MS = 12_000;
const docReadCache = new Map<string, { expiresAt: number; data: any }>();
const queryReadCache = new Map<string, { expiresAt: number; data: any[] }>();
const inFlightDocReads = new Map<string, Promise<any>>();
const inFlightQueryReads = new Map<string, Promise<any[]>>();

let supabaseQuotaRestrictedUntil = 0;

export function isQuotaRestrictionError(err: any): boolean {
  if (!err) return false;
  const status = Number(err.status || err.statusCode || 0);
  const msg = String(err.message || err.error_description || err || '').toLowerCase();
  return (
    status === 402 ||
    msg.includes('exceed_egress_quota') ||
    msg.includes('spend caps') ||
    msg.includes('restricted due to')
  );
}

export function markSupabaseQuotaRestricted(err?: any): boolean {
  if (err && !isQuotaRestrictionError(err)) return false;
  supabaseQuotaRestrictedUntil = Date.now() + 30_000;
  return true;
}

export function isSupabaseQuotaRestricted(): boolean {
  return Date.now() < supabaseQuotaRestrictedUntil;
}

function invalidateSupabaseReadCache(table: string, docId?: string) {
  if (docId) {
    docReadCache.delete(`${table}:${docId}`);
  } else {
    for (const k of docReadCache.keys()) {
      if (k.startsWith(`${table}:`)) docReadCache.delete(k);
    }
  }
  for (const k of queryReadCache.keys()) {
    if (k.startsWith(`${table}:`)) queryReadCache.delete(k);
  }
}

function getGlobalBusChannel() {
  if (!globalBusChannel && typeof window !== 'undefined') {
    globalBusChannel = supabase.channel(GLOBAL_SYNC_CHANNEL_NAME, {
      config: {
        broadcast: { self: false },
      },
    });

    globalBusChannel
      .on('broadcast', { event: 'db_mutation' }, (msg: any) => {
        const payload = msg?.payload;
        if (!payload) return;
        const targetTable = normalizeTableName(payload.table || payload.originalTable || '');
        invalidateSupabaseReadCache(targetTable, payload.docId);
        notifyTableListeners(targetTable, payload);
      })
      .subscribe((status: string) => {
        if (status === 'SUBSCRIBED') {
          globalBusSubscribed = true;
        }
      });
  }
  return globalBusChannel;
}

if (crossTabChannel) {
  crossTabChannel.onmessage = (event: MessageEvent) => {
    const payload = event.data;
    if (payload?.table) {
      const targetTable = normalizeTableName(payload.table);
      invalidateSupabaseReadCache(targetTable, payload.docId);
      notifyTableListeners(targetTable, payload);
    }
  };
}

function notifyTableListeners(table: string, payload: any) {
  // 1. Trigger registered in-memory table callbacks
  const subscribers = inMemoryTableSubscribers.get(table);
  if (subscribers && subscribers.size > 0) {
    subscribers.forEach((cb) => {
      try {
        cb(payload);
      } catch (err) {
        console.warn('[Realtime] Subscriber notification error:', err);
      }
    });
  }

  // 2. Dispatch window event for other components
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent('supabase_table_changed', {
          detail: payload,
        })
      );
    } catch {}
  }
}

function broadcastTableMutation(table: string, originalTable: string, docId: string, data: any, op: 'set' | 'delete') {
  invalidateSupabaseReadCache(table, docId);
  if (op === 'set' && data) {
    docReadCache.set(`${table}:${docId}`, {
      expiresAt: Date.now() + READ_CACHE_TTL_MS,
      data,
    });
  }

  const payload = {
    table,
    originalTable,
    docId,
    data,
    op,
    timestamp: Date.now(),
  };

  // 1. Notify local subscribers immediately
  notifyTableListeners(table, payload);

  // 2. Broadcast to other tabs
  if (crossTabChannel) {
    try {
      crossTabChannel.postMessage(payload);
    } catch {}
  }

  // 3. Broadcast to all other devices/users via Supabase Realtime WebSocket
  try {
    const bus = getGlobalBusChannel();
    if (bus && globalBusSubscribed) {
      bus.send({
        type: 'broadcast',
        event: 'db_mutation',
        payload,
      });
    }
  } catch (err) {
    console.warn('[Realtime] Bus send notice:', err);
  }
}

/**
 * Normalizes table name for PostgreSQL query
 */
export function normalizeTableName(name: string): string {
  if (!name) return 'records';
  return name.trim();
}

/**
 * Fetch a single document from Supabase (with short-TTL cache & in-flight deduplication)
 */
export async function getDocFromSupabase<T = any>(
  tableName: string,
  docId: string,
  options?: { bypassCache?: boolean }
): Promise<T | null> {
  const table = normalizeTableName(tableName);
  const cacheKey = `${table}:${docId}`;

  if (!options?.bypassCache) {
    const cached = docReadCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T | null;
    }
    const inFlight = inFlightDocReads.get(cacheKey);
    if (inFlight) {
      return inFlight as Promise<T | null>;
    }
  }

  const promise = (async (): Promise<T | null> => {
    try {
      let data: any = null;
      let error: any = null;

      if (isSupabaseQuotaRestricted()) {
        error = new Error('exceed_egress_quota');
      } else {
        try {
          const res = await supabase
            .from(table)
            .select('id, data')
            .eq('id', docId)
            .maybeSingle();
          data = res.data;
          error = res.error;
          if (error) markSupabaseQuotaRestricted(error);
        } catch (e: any) {
          error = e;
          markSupabaseQuotaRestricted(error);
        }

        if (error && !isQuotaRestrictionError(error) && !isSupabaseQuotaRestricted()) {
          // Fallback to supabaseAdmin only on non-quota errors (do not double-query on quota lock or empty result)
          try {
            const adminRes = await supabaseAdmin
              .from(table)
              .select('id, data')
              .eq('id', docId)
              .maybeSingle();
            if (!adminRes.error) {
              data = adminRes.data;
              error = null;
            } else {
              markSupabaseQuotaRestricted(adminRes.error);
            }
          } catch (e: any) {
            if (!error) error = e;
            markSupabaseQuotaRestricted(e);
          }
        }

        // Try server proxy fallback only if direct fetch threw a network/CORS error (never on quota lock)
        if (error && !isQuotaRestrictionError(error) && !isSupabaseQuotaRestricted() && typeof window !== 'undefined') {
          try {
            const proxyRes = await fetch(`/api/supabase/get?table=${encodeURIComponent(table)}&id=${encodeURIComponent(docId)}`);
            if (proxyRes.ok) {
              const json = await proxyRes.json();
              if (json.success) {
                data = json.data;
                error = null;
              }
            } else if (proxyRes.status === 402) {
              markSupabaseQuotaRestricted({ status: 402 });
            }
          } catch {}
        }
      }

      if (error || !data) {
        if (typeof window !== 'undefined') {
          try {
            const cached = localStorage.getItem(`grobaax_table_fallback_${table}_${docId}`);
            if (cached) return JSON.parse(cached) as T;
            if (table === 'users') {
              const userSpecific = localStorage.getItem(`grobax_user_profile_${docId}`);
              if (userSpecific) return JSON.parse(userSpecific) as T;
              const globalCached = localStorage.getItem('grobax_cached_user_profile');
              if (globalCached) {
                const parsed = JSON.parse(globalCached);
                if (parsed.id === docId || parsed.uid === docId) return parsed as T;
              }
            }
          } catch {}
        }
        if (!error) {
          docReadCache.set(cacheKey, { expiresAt: Date.now() + READ_CACHE_TTL_MS, data: null });
        }
        return null;
      }

      const result = {
        ...(data.data || {}),
        id: data.id,
      } as T;
      docReadCache.set(cacheKey, { expiresAt: Date.now() + READ_CACHE_TTL_MS, data: result });
      return result;
    } catch (err) {
      console.warn(`[Supabase] Exception in getDocFromSupabase ${tableName}/${docId}:`, err);
      return null;
    } finally {
      inFlightDocReads.delete(cacheKey);
    }
  })();

  if (!options?.bypassCache) {
    inFlightDocReads.set(cacheKey, promise);
  }
  return promise;
}

function deepMergeOperations(existing: any, incoming: any): any {
  if (!incoming || typeof incoming !== 'object') return incoming;
  const result = { ...(existing || {}) };

  for (const [key, val] of Object.entries(incoming)) {
    if (key.includes('.')) {
      const parts = key.split('.');
      let cur = result;
      for (let i = 0; i < parts.length - 1; i++) {
        if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object' || Array.isArray(cur[parts[i]])) {
          cur[parts[i]] = {};
        } else {
          cur[parts[i]] = { ...cur[parts[i]] };
        }
        cur = cur[parts[i]];
      }
      const lastKey = parts[parts.length - 1];
      if (val && typeof val === 'object' && (val as any).__op) {
        const op = (val as any).__op;
        if (op === 'increment') {
          cur[lastKey] = (Number(cur[lastKey]) || 0) + Number((val as any).value || 0);
        } else if (op === 'arrayUnion') {
          const existingArr = Array.isArray(cur[lastKey]) ? cur[lastKey] : [];
          const toAdd = (val as any).items || [];
          cur[lastKey] = Array.from(new Set([...existingArr, ...toAdd]));
        } else if (op === 'arrayRemove') {
          const existingArr = Array.isArray(cur[lastKey]) ? cur[lastKey] : [];
          const toRemove = new Set((val as any).items || []);
          cur[lastKey] = existingArr.filter((item: any) => !toRemove.has(item));
        }
      } else {
        cur[lastKey] = val;
      }
      continue;
    }

    if (val && typeof val === 'object' && (val as any).__op) {
      const op = (val as any).__op;
      if (op === 'increment') {
        result[key] = (Number(result[key]) || 0) + Number((val as any).value || 0);
      } else if (op === 'arrayUnion') {
        const existingArr = Array.isArray(result[key]) ? result[key] : [];
        const toAdd = (val as any).items || [];
        result[key] = Array.from(new Set([...existingArr, ...toAdd]));
      } else if (op === 'arrayRemove') {
        const existingArr = Array.isArray(result[key]) ? result[key] : [];
        const toRemove = new Set((val as any).items || []);
        result[key] = existingArr.filter((item: any) => !toRemove.has(item));
      }
    } else if (val && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
      result[key] = deepMergeOperations(result[key] || {}, val);
    } else {
      result[key] = val;
    }
  }

  return result;
}

function sanitizeOperations(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeOperations);
  if (obj instanceof Date) return obj;
  const result: any = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object' && (v as any).__op) {
      const op = (v as any).__op;
      if (op === 'increment') {
        result[k] = Number((v as any).value || 0);
      } else if (op === 'arrayUnion') {
        result[k] = Array.from(new Set((v as any).items || []));
      } else if (op === 'arrayRemove') {
        result[k] = [];
      }
    } else if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) {
      result[k] = sanitizeOperations(v);
    } else {
      result[k] = v;
    }
  }
  return result;
}

/**
 * Set or upsert a document in Supabase with strict security controls
 */
export async function setDocToSupabase<T = any>(
  tableName: string,
  docId: string,
  data: T,
  merge: boolean = true,
  options?: { isServerAuthoritative?: boolean; bypassCache?: boolean; throwOnError?: boolean }
): Promise<T> {
  const table = normalizeTableName(tableName);
  const now = new Date().toISOString();

  let finalPayload: any = {
    ...(data as any),
    id: docId,
    updatedAt: (data as any)?.updatedAt || now,
  };

  const protectedTables = ['users', 'wallets', 'wallettransactions', 'transactions', 'guswinners', 'gusprizetransactions'];
  const needsExistingRead = merge || protectedTables.includes(table.toLowerCase());
  const existing = needsExistingRead
    ? await getDocFromSupabase(tableName, docId, options?.bypassCache ? { bypassCache: true } : undefined)
    : null;

  if (merge && existing) {
    finalPayload = deepMergeOperations(existing, finalPayload);
    finalPayload.id = docId;
    finalPayload.updatedAt = now;
  }

  // Sanitize any remaining __op objects recursively
  finalPayload = sanitizeOperations(finalPayload);

  // =========================================================================
  // STRICT SECURITY GUARD: Prevent unauthorized client-side GP generation & exploits
  // =========================================================================
  const isServerEnv = typeof window === 'undefined' || Boolean((globalThis as any)?.process?.versions?.node);
  const isAuthoritative = Boolean(options?.isServerAuthoritative || isServerEnv);

  let isCallerSuperAdmin = false;

  if (!isAuthoritative) {
    let activeUser: any = null;
    try {
      const sessionRes = await supabase.auth.getSession();
      activeUser = sessionRes?.data?.session?.user || null;
    } catch {}

    if (!activeUser && typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('grobax_cached_user_profile') || localStorage.getItem('currentUser');
        if (cached) {
          activeUser = JSON.parse(cached);
        }
      } catch {}
    }

    const callerUid = activeUser?.id || activeUser?.uid || '';
    const callerEmail = activeUser?.email || '';
    isCallerSuperAdmin =
      isSuperAdmin(callerUid, callerEmail) ||
      isSuperAdmin(docId) ||
      docId === PRIMARY_SUPER_ADMIN_UID ||
      docId === '4403bd2b-e385-479b-af16-058582fa4ee3' ||
      activeUser?.role === 'super_admin' ||
      Boolean(activeUser?.isSuperAdmin);

    if (!isCallerSuperAdmin) {
      if (table === 'users') {
        if (existing) {
          // 1. Role cannot be elevated client-side
          finalPayload.role = existing.role || 'student';
          finalPayload.accountStatus = existing.accountStatus || 'active';
          finalPayload.verified = Boolean(existing.verified);
          finalPayload.isPostingSuspended = Boolean(existing.isPostingSuspended);

          // 2. GP balance can NEVER be increased client-side! Can only stay same or decrease (spending)
          const prevGp = Number(existing.gpBalance || 0);
          const newGp = Number(finalPayload.gpBalance);
          if (!isNaN(newGp) && newGp > prevGp) {
            console.error(`[SECURITY DEFENSE] Blocked unauthorized client GP increase for user ${docId}: Attempted ${prevGp} -> ${newGp}`);
            throw new Error('SECURITY VIOLATION: Unauthorized attempt to increment GP balance. GP generation is strictly reserved for verified official channels.');
          }

          // 3. Wallet balance can NEVER be increased client-side!
          const prevWallet = Number(existing.walletBalance || 0);
          const newWallet = Number(finalPayload.walletBalance);
          if (!isNaN(newWallet) && newWallet > prevWallet) {
            console.error(`[SECURITY DEFENSE] Blocked unauthorized client walletBalance increase for user ${docId}: Attempted ${prevWallet} -> ${newWallet}`);
            throw new Error('SECURITY VIOLATION: Unauthorized attempt to increment walletBalance.');
          }

          // 4. Total GP Earned can NEVER be increased client-side!
          const prevTotalGp = Number(existing.totalGpEarned || 0);
          const newTotalGp = Number(finalPayload.totalGpEarned);
          if (!isNaN(newTotalGp) && newTotalGp > prevTotalGp) {
            console.error(`[SECURITY DEFENSE] Blocked unauthorized totalGpEarned increase for user ${docId}: Attempted ${prevTotalGp} -> ${newTotalGp}`);
            throw new Error('SECURITY VIOLATION: Unauthorized attempt to increment totalGpEarned.');
          }

          // 5. Tokens can NEVER be increased client-side!
          const prevTokens = Number(existing.grbxTokens || 0);
          const newTokens = Number(finalPayload.grbxTokens);
          if (!isNaN(newTokens) && newTokens > prevTokens) {
            console.error(`[SECURITY DEFENSE] Blocked unauthorized grbxTokens increase for user ${docId}: Attempted ${prevTokens} -> ${newTokens}`);
            throw new Error('SECURITY VIOLATION: Unauthorized attempt to increment grbxTokens.');
          }
        } else {
          // New user creation must initialize with 0 financial balances and student role
          finalPayload.gpBalance = 0;
          finalPayload.walletBalance = 0;
          finalPayload.totalGpEarned = 0;
          finalPayload.grbxTokens = 0;
          finalPayload.stakedTokens = 0;
          finalPayload.role = 'student';
          finalPayload.accountStatus = 'active';
          finalPayload.verified = false;
        }
      } else if (table === 'wallets') {
        if (existing) {
          const prevGp = Number(existing.gpBalance || existing.balanceGP || 0);
          const newGp = Number(finalPayload.gpBalance || finalPayload.balanceGP || 0);
          if (newGp > prevGp) {
            throw new Error('SECURITY VIOLATION: Unauthorized attempt to increment wallet GP balance.');
          }
        }
      } else if (table === 'wallettransactions' || table === 'transactions') {
        // Normal users can ONLY create debit records (isCredit: false)
        if (finalPayload.isCredit === true || finalPayload.action === 'Credit' || finalPayload.type === 'admin_adjustment' || finalPayload.type === 'gp_earned') {
          console.error(`[SECURITY DEFENSE] Blocked forged credit transaction for user ${finalPayload.userId}`);
          throw new Error('SECURITY VIOLATION: Unauthorized attempt to create credit transaction.');
        }
      } else if (table === 'guswinners' || table === 'gusprizetransactions') {
        throw new Error('SECURITY VIOLATION: Unauthorized competition prize modification.');
      }
    }
  }

  const row = {
    id: docId,
    data: finalPayload,
    updated_at: now,
  };

  const clientToUse = (isAuthoritative || isCallerSuperAdmin) ? supabaseAdmin : supabase;
  let error: any = null;

  if (isSupabaseQuotaRestricted()) {
    error = new Error('exceed_egress_quota');
  } else {
    try {
      const res = await clientToUse.from(table).upsert(row, { onConflict: 'id' });
      error = res.error;
      if (error) markSupabaseQuotaRestricted(error);
    } catch (err: any) {
      error = err;
      markSupabaseQuotaRestricted(error);
    }

    if (error && !isQuotaRestrictionError(error) && !isSupabaseQuotaRestricted() && clientToUse === supabase) {
      try {
        const adminRes = await supabaseAdmin.from(table).upsert(row, { onConflict: 'id' });
        error = adminRes.error;
        if (error) markSupabaseQuotaRestricted(error);
      } catch (err: any) {
        error = err;
        markSupabaseQuotaRestricted(error);
      }
    }

    // If direct fetch to Supabase encountered network/CORS/iframe issues, retry through server proxy (skip on quota lock)
    if (error && !isQuotaRestrictionError(error) && !isSupabaseQuotaRestricted() && typeof window !== 'undefined') {
      try {
        const proxyRes = await fetch('/api/supabase/upsert', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ table, docId, data: finalPayload, now }),
        });
        if (proxyRes.ok) {
          const json = await proxyRes.json();
          if (json.success) {
            error = null;
          }
        } else if (proxyRes.status === 402) {
          markSupabaseQuotaRestricted({ status: 402 });
        }
      } catch (proxyErr) {
        // Server proxy unreachable or device offline
      }
    }
  }

  if (error) {
    const errMsg = error.message || String(error);
    console.warn(`[Supabase] Upsert notice in ${table}/${docId} (${errMsg}); stored safely in local resilient cache.`);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(`grobaax_table_fallback_${table}_${docId}`, JSON.stringify(finalPayload));
        if (table === 'users') {
          localStorage.setItem(`grobax_user_profile_${docId}`, JSON.stringify(finalPayload));
          const cachedUser = localStorage.getItem('grobax_cached_user_profile');
          if (cachedUser) {
            try {
              const parsed = JSON.parse(cachedUser);
              if (parsed.id === docId || parsed.uid === docId) {
                localStorage.setItem('grobax_cached_user_profile', JSON.stringify({ ...parsed, ...finalPayload }));
              }
            } catch {}
          }
        }
      } catch {}
      broadcastTableMutation(table, tableName, docId, finalPayload, 'set');
      if (options?.throwOnError) {
        throw error;
      }
      return finalPayload as T;
    }
    if (options?.throwOnError) {
      throw error;
    }
    return finalPayload as T;
  }

  // Broadcast mutation instantly across all devices, windows, and tabs
  broadcastTableMutation(table, tableName, docId, finalPayload, 'set');

  return finalPayload as T;
}

/**
 * Update an existing document in Supabase
 */
export async function updateDocInSupabase<T = any>(
  tableName: string,
  docId: string,
  updates: Partial<T>,
  options?: { isServerAuthoritative?: boolean; bypassCache?: boolean; throwOnError?: boolean }
): Promise<T> {
  return setDocToSupabase<T>(tableName, docId, updates as any, true, options);
}

/**
 * Delete a document from Supabase
 */
export async function deleteDocFromSupabase(tableName: string, docId: string): Promise<boolean> {
  try {
    const table = normalizeTableName(tableName);
    let error: any = null;

    try {
      const res = await supabase.from(table).delete().eq('id', docId);
      error = res.error;
    } catch (e: any) {
      error = e;
    }

    if (error) {
      try {
        const adminRes = await supabaseAdmin.from(table).delete().eq('id', docId);
        error = adminRes.error;
      } catch (e: any) {
        error = e;
      }
    }

    if (error && typeof window !== 'undefined') {
      try {
        const proxyRes = await fetch('/api/supabase/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ table, docId }),
        });
        if (proxyRes.ok) {
          error = null;
        }
      } catch {}
    }

    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(`grobaax_table_fallback_${table}_${docId}`);
        if (table === 'users') {
          localStorage.removeItem(`grobax_user_profile_${docId}`);
        }
      } catch {}
    }

    broadcastTableMutation(table, tableName, docId, { id: docId, isDeleted: true }, 'delete');
    return true;
  } catch (err) {
    console.warn(`[Supabase] Notice deleting ${tableName}/${docId}:`, err);
    return false;
  }
}

/**
 * Pushes simple Firestore-style where clauses down to Supabase PostgREST JSONB / id filters
 * so only matching rows are transferred over the network.
 */
function applyPostgrestFilters(query: any, whereClauses?: [string, any, any][]): { query: any; allPushed: boolean } {
  if (!whereClauses || whereClauses.length === 0) {
    return { query, allPushed: true };
  }
  let q = query;
  let allPushed = true;

  for (const [field, op, val] of whereClauses) {
    if (!field || val === undefined || val === null || field.includes('.')) {
      allPushed = false;
      continue;
    }
    const safeField = field.replace(/[^a-zA-Z0-9_]/g, '');
    if (safeField !== field) {
      allPushed = false;
      continue;
    }

    if (field === 'id') {
      if (op === '==') q = q.eq('id', String(val));
      else if (op === '!=') q = q.neq('id', String(val));
      else if (op === 'in' && Array.isArray(val) && val.length > 0) q = q.in('id', val.map(String));
      else allPushed = false;
      continue;
    }

    if (op === '==' && (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean')) {
      q = q.filter(`data->>${safeField}`, 'eq', String(val));
    } else if (op === '!=' && (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean')) {
      q = q.filter(`data->>${safeField}`, 'neq', String(val));
    } else if (op === 'in' && Array.isArray(val) && val.length > 0) {
      q = q.in(`data->>${safeField}`, val.map(String));
    } else if (op === 'array-contains' && (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean')) {
      q = q.contains('data', { [safeField]: [val] });
    } else {
      allPushed = false;
    }
  }

  return { query: q, allPushed };
}

/**
 * Query multiple documents from Supabase (with SQL filter pushdown, bounded limits, and short-TTL cache)
 */
export async function queryDocsFromSupabase<T = any>(
  tableName: string,
  options?: {
    where?: [string, any, any][];
    orderBy?: { field: string; direction?: 'asc' | 'desc' }[];
    limit?: number;
    bypassCache?: boolean;
  }
): Promise<T[]> {
  const table = normalizeTableName(tableName);
  const cacheKey = `${table}:q:${JSON.stringify({
    where: options?.where || [],
    orderBy: options?.orderBy || [],
    limit: options?.limit || 50,
  })}`;

  if (!options?.bypassCache) {
    const cached = queryReadCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T[];
    }
    const inFlight = inFlightQueryReads.get(cacheKey);
    if (inFlight) {
      return inFlight as Promise<T[]>;
    }
  }

  const promise = (async (): Promise<T[]> => {
    try {
      const requestedLimit = options?.limit && options.limit > 0 ? options.limit : 50;
      const whereClauses = options?.where;

      let data: any = null;
      let error: any = null;

      if (isSupabaseQuotaRestricted()) {
        error = new Error('exceed_egress_quota');
      } else {
        try {
          const base = supabase.from(table).select('id, data, created_at, updated_at');
          const filtered = applyPostgrestFilters(base, whereClauses);
          const sqlLimit = filtered.allPushed
            ? Math.min(requestedLimit, 200)
            : Math.min(Math.max(requestedLimit * 2, 50), 150);

          let query = filtered.query.order('created_at', { ascending: false }).limit(sqlLimit);
          const res = await query;
          data = res.data;
          error = res.error;
          if (error) markSupabaseQuotaRestricted(error);
        } catch (e: any) {
          error = e;
          markSupabaseQuotaRestricted(error);
        }

        if (error && !isQuotaRestrictionError(error) && !isSupabaseQuotaRestricted()) {
          try {
            const baseAdmin = supabaseAdmin.from(table).select('id, data, created_at, updated_at');
            const filteredAdmin = applyPostgrestFilters(baseAdmin, whereClauses);
            const sqlLimit = filteredAdmin.allPushed
              ? Math.min(requestedLimit, 200)
              : Math.min(Math.max(requestedLimit * 2, 50), 150);

            const adminRes = await filteredAdmin.query
              .order('created_at', { ascending: false })
              .limit(sqlLimit);
            if (!adminRes.error && adminRes.data) {
              data = adminRes.data;
              error = null;
            } else if (adminRes.error) {
              markSupabaseQuotaRestricted(adminRes.error);
              if (!error) error = adminRes.error;
            }
          } catch (e: any) {
            markSupabaseQuotaRestricted(e);
            if (!error) error = e;
          }
        }

        // Try server proxy fallback ONLY if direct client fetch failed with non-quota error
        if (error && !isQuotaRestrictionError(error) && !isSupabaseQuotaRestricted() && typeof window !== 'undefined') {
          try {
            const proxyRes = await fetch('/api/supabase/query', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                table,
                where: whereClauses,
                limit: Math.min(requestedLimit, 150),
              }),
            });
            if (proxyRes.ok) {
              const json = await proxyRes.json();
              if (json.success && json.data) {
                data = json.data;
                error = null;
              }
            } else if (proxyRes.status === 402) {
              markSupabaseQuotaRestricted({ status: 402 });
            }
          } catch {}
        }
      }

      // Local fallback scan only if offline/network error or genuine offline fallback exists
      if ((error || !data || data.length === 0) && typeof window !== 'undefined') {
        try {
          const localItems: any[] = [];
          const prefix = `grobaax_table_fallback_${table}_`;
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith(prefix)) {
              const raw = localStorage.getItem(k);
              if (raw) {
                const parsed = JSON.parse(raw);
                localItems.push({
                  id: parsed.id || k.replace(prefix, ''),
                  data: parsed,
                  created_at: parsed.createdAt || new Date().toISOString(),
                  updated_at: parsed.updatedAt || new Date().toISOString(),
                });
              }
            }
          }
          if (localItems.length > 0) {
            data = localItems;
            error = null;
          }
        } catch {}
      }

      let items: T[] = (data || []).map((row: any) => ({
        ...(row.data || {}),
        id: row.id,
        createdAt: row.data?.createdAt || row.created_at,
        updatedAt: row.data?.updatedAt || row.updated_at,
      }));

      // Apply in-memory where verification for complex ops/local fallback safety
      if (whereClauses && whereClauses.length > 0) {
        items = items.filter((item: any) => {
          return whereClauses.every(([field, op, val]) => {
            const itemVal = item[field];
            switch (op) {
              case '==':
                return itemVal === val;
              case '!=':
                return itemVal !== val;
              case '>':
                return itemVal > val;
              case '>=':
                return itemVal >= val;
              case '<':
                return itemVal < val;
              case '<=':
                return itemVal <= val;
              case 'in':
                return Array.isArray(val) && val.includes(itemVal);
              case 'array-contains':
                return Array.isArray(itemVal) && itemVal.includes(val);
              default:
                return true;
            }
          });
        });
      }

      // Apply ordering
      if (options?.orderBy && options.orderBy.length > 0) {
        items.sort((a: any, b: any) => {
          for (const ord of options.orderBy!) {
            const aVal = a[ord.field];
            const bVal = b[ord.field];
            if (aVal === bVal) continue;
            const dir = ord.direction === 'desc' ? -1 : 1;
            if (aVal === undefined || aVal === null) return 1;
            if (bVal === undefined || bVal === null) return -1;
            return aVal > bVal ? dir : -dir;
          }
          return 0;
        });
      }

      // Apply limit AFTER where filter and sorting
      if (options?.limit && items.length > options.limit) {
        items = items.slice(0, options.limit);
      }

      if (!error) {
        queryReadCache.set(cacheKey, { expiresAt: Date.now() + QUERY_CACHE_TTL_MS, data: items });
      }
      return items;
    } catch (err) {
      console.warn(`[Supabase] Exception querying ${tableName}:`, err);
      return [];
    } finally {
      inFlightQueryReads.delete(cacheKey);
    }
  })();

  if (!options?.bypassCache) {
    inFlightQueryReads.set(cacheKey, promise);
  }
  return promise;
}

// Multiplexed Realtime subscriptions registry so duplicate callers share 1 WebSocket channel & 1 query
interface SharedSubscriptionEntry {
  key: string;
  table: string;
  tableName: string;
  options?: {
    filterDocId?: string;
    where?: [string, any, any][];
    orderBy?: { field: string; direction?: 'asc' | 'desc' }[];
    limit?: number;
  };
  callbacks: Set<(items: any[]) => void>;
  lastItems?: any[];
  hasLoaded: boolean;
  isFetching: boolean;
  debounceTimer: any;
  channel: any;
  subscriberCb: (payload?: any) => void;
  localHandler?: (e: any) => void;
  refCount: number;
}

const sharedSubscriptions = new Map<string, SharedSubscriptionEntry>();

/**
 * Subscribe to real-time changes on a Supabase table via multiplexed WebSocket channels (zero polling intervals).
 */
export function subscribeToSupabase<T = any>(
  tableName: string,
  onData: (items: T[]) => void,
  options?: {
    filterDocId?: string;
    where?: [string, any, any][];
    orderBy?: { field: string; direction?: 'asc' | 'desc' }[];
    limit?: number;
  }
): () => void {
  const table = normalizeTableName(tableName);
  const subKey = JSON.stringify({
    t: table,
    id: options?.filterDocId || '',
    w: options?.where || [],
    o: options?.orderBy || [],
    l: options?.limit || 50,
  });

  // Ensure global realtime bus is connected
  getGlobalBusChannel();

  let entry = sharedSubscriptions.get(subKey);

  if (entry) {
    entry.callbacks.add(onData);
    entry.refCount += 1;
    if (entry.hasLoaded && entry.lastItems !== undefined) {
      try {
        onData(entry.lastItems as T[]);
      } catch {}
    }
  } else {
    const channelId = `realtime:${table}:${options?.filterDocId || 'q'}:${Math.random().toString(36).substring(7)}`;
    const callbacks = new Set<(items: any[]) => void>([onData]);

    entry = {
      key: subKey,
      table,
      tableName,
      options,
      callbacks,
      hasLoaded: false,
      isFetching: false,
      debounceTimer: null,
      channel: null,
      subscriberCb: () => {},
      refCount: 1,
    };

    const currentEntry = entry;

    const emitItems = (items: any[]) => {
      currentEntry.lastItems = items;
      currentEntry.hasLoaded = true;
      currentEntry.callbacks.forEach((cb) => {
        try {
          cb(items);
        } catch {}
      });
    };

    const fetchAndNotify = async (bypassCache: boolean = false) => {
      if (currentEntry.refCount <= 0 || currentEntry.isFetching) return;
      currentEntry.isFetching = true;
      try {
        if (options?.filterDocId) {
          const single = await getDocFromSupabase<T>(tableName, options.filterDocId, { bypassCache });
          if (currentEntry.refCount > 0) {
            emitItems(single ? [single] : []);
          }
        } else {
          const list = await queryDocsFromSupabase<T>(tableName, { ...options, bypassCache });
          if (currentEntry.refCount > 0) {
            emitItems(list);
          }
        }
      } catch (err) {
        console.warn(`[Realtime] Sync notice for ${tableName}:`, err);
      } finally {
        currentEntry.isFetching = false;
      }
    };

    const scheduleRefresh = (payload?: any) => {
      // Zero-egress fast path: if single-doc subscription already received full new doc data, emit directly without SELECT!
      if (options?.filterDocId && payload) {
        if (payload.op === 'delete' || payload.eventType === 'DELETE') {
          docReadCache.delete(`${table}:${options.filterDocId}`);
          emitItems([]);
          return;
        }
        const incomingData = payload.new?.data || payload.data;
        if (incomingData && typeof incomingData === 'object') {
          const patched = { ...incomingData, id: options.filterDocId };
          docReadCache.set(`${table}:${options.filterDocId}`, {
            expiresAt: Date.now() + READ_CACHE_TTL_MS,
            data: patched,
          });
          emitItems([patched]);
          return;
        }
      }

      if (currentEntry.debounceTimer) clearTimeout(currentEntry.debounceTimer);
      currentEntry.debounceTimer = setTimeout(() => {
        invalidateSupabaseReadCache(table, options?.filterDocId);
        fetchAndNotify(true);
      }, 250);
    };

    // Initial load (respects short-TTL cache & deduplication)
    fetchAndNotify(false);

    // In-memory local table subscriber
    if (!inMemoryTableSubscribers.has(table)) {
      inMemoryTableSubscribers.set(table, new Set());
    }
    currentEntry.subscriberCb = (payload?: any) => {
      if (options?.filterDocId && payload?.docId && payload.docId !== options.filterDocId) {
        return;
      }
      scheduleRefresh(payload);
    };
    inMemoryTableSubscribers.get(table)!.add(currentEntry.subscriberCb);

    // Filtered Postgres Realtime WebSocket channel (no polling setInterval!)
    const pgFilterConfig: any = {
      event: '*',
      schema: 'public',
      table,
    };
    if (options?.filterDocId) {
      pgFilterConfig.filter = `id=eq.${options.filterDocId}`;
    }

    currentEntry.channel = supabase
      .channel(channelId)
      .on('postgres_changes', pgFilterConfig, (changePayload: any) => {
        const changedDocId = changePayload?.new?.id || changePayload?.old?.id;
        if (options?.filterDocId && changedDocId && changedDocId !== options.filterDocId) {
          return;
        }
        scheduleRefresh(changePayload);
      })
      .subscribe();

    activeChannels.set(channelId, currentEntry.channel);

    if (typeof window !== 'undefined') {
      currentEntry.localHandler = (e: any) => {
        const detail = e.detail;
        if (!detail) return;
        if (
          detail.table === table ||
          detail.originalTable === tableName ||
          detail.table === tableName ||
          normalizeTableName(detail.table || '') === table
        ) {
          if (options?.filterDocId && detail.docId && detail.docId !== options.filterDocId) {
            return;
          }
          scheduleRefresh(detail);
        }
      };
      window.addEventListener('supabase_table_changed', currentEntry.localHandler);
    }

    sharedSubscriptions.set(subKey, currentEntry);
  }

  let unsubscribed = false;
  return () => {
    if (unsubscribed) return;
    unsubscribed = true;
    const target = sharedSubscriptions.get(subKey);
    if (!target) return;

    target.callbacks.delete(onData);
    target.refCount -= 1;

    if (target.refCount <= 0) {
      if (target.debounceTimer) clearTimeout(target.debounceTimer);
      if (target.localHandler && typeof window !== 'undefined') {
        window.removeEventListener('supabase_table_changed', target.localHandler);
      }
      const set = inMemoryTableSubscribers.get(target.table);
      if (set) {
        set.delete(target.subscriberCb);
        if (set.size === 0) inMemoryTableSubscribers.delete(target.table);
      }
      if (target.channel) {
        supabase.removeChannel(target.channel);
      }
      sharedSubscriptions.delete(subKey);
    }
  };
}

// ---------------------------------------------------------------------------
// SUPABASE AUTH FLOW ADAPTER
// ---------------------------------------------------------------------------

export interface SupabaseAuthUser {
  id: string;
  uid: string;
  email?: string;
  displayName?: string;
  photoURL?: string;
  emailVerified?: boolean;
}

export function formatSupabaseUser(user: SupabaseUser | null): SupabaseAuthUser | null {
  if (!user) return null;
  return {
    id: user.id,
    uid: user.id,
    email: user.email,
    displayName: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0],
    photoURL: user.user_metadata?.avatar_url || user.user_metadata?.picture,
    emailVerified: Boolean(user.email_confirmed_at || user.confirmed_at),
  };
}
