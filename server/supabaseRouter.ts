import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../src/lib/supabase';

export const supabaseRouter = Router();

// Resilient server-side upsert proxy (bypasses browser CORS, CSP, or iframe fetch blocks)
supabaseRouter.post('/upsert', async (req: Request, res: Response) => {
  try {
    const { table, docId, data, now } = req.body;
    if (!table || !docId || !data) {
      return res.status(400).json({ success: false, error: 'Missing table, docId, or data' });
    }

    const row = {
      id: docId,
      data,
      updated_at: now || new Date().toISOString(),
    };

    const { error } = await supabaseAdmin.from(table).upsert(row, { onConflict: 'id' });

    if (error) {
      console.warn(`[Supabase Proxy] Server upsert notice in ${table}/${docId}:`, error.message);
      return res.status(500).json({ success: false, error: error.message });
    }

    return res.json({ success: true, id: docId });
  } catch (err: any) {
    console.error('[Supabase Proxy] Exception during server upsert:', err?.message || err);
    return res.status(500).json({ success: false, error: err?.message || 'Server error' });
  }
});

// Resilient server-side get document proxy
supabaseRouter.get('/get', async (req: Request, res: Response) => {
  try {
    const table = String(req.query.table || '');
    const docId = String(req.query.id || '');
    if (!table || !docId) {
      return res.status(400).json({ success: false, error: 'Missing table or id query param' });
    }

    const { data, error } = await supabaseAdmin
      .from(table)
      .select('id, data')
      .eq('id', docId)
      .maybeSingle();

    if (error) {
      console.warn(`[Supabase Proxy] Server get notice in ${table}/${docId}:`, error.message);
      return res.status(500).json({ success: false, error: error.message });
    }

    return res.json({ success: true, data: data || null });
  } catch (err: any) {
    console.error('[Supabase Proxy] Exception during server get:', err?.message || err);
    return res.status(500).json({ success: false, error: err?.message || 'Server error' });
  }
});

// Resilient server-side query proxy
supabaseRouter.post('/query', async (req: Request, res: Response) => {
  try {
    const { table, where: whereClauses, limit = 50 } = req.body;
    if (!table) {
      return res.status(400).json({ success: false, error: 'Missing table in query' });
    }

    let query: any = supabaseAdmin
      .from(table)
      .select('id, data, created_at, updated_at')
      .order('created_at', { ascending: false });

    if (Array.isArray(whereClauses)) {
      for (const clause of whereClauses) {
        if (!Array.isArray(clause) || clause.length < 3) continue;
        const [field, op, val] = clause;
        if (!field || val === undefined || val === null || String(field).includes('.')) continue;
        const safeField = String(field).replace(/[^a-zA-Z0-9_]/g, '');
        if (safeField !== field) continue;

        if (field === 'id') {
          if (op === '==') query = query.eq('id', String(val));
          else if (op === '!=') query = query.neq('id', String(val));
          else if (op === 'in' && Array.isArray(val) && val.length > 0) query = query.in('id', val.map(String));
        } else if (op === '==' && (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean')) {
          query = query.filter(`data->>${safeField}`, 'eq', String(val));
        } else if (op === '!=' && (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean')) {
          query = query.filter(`data->>${safeField}`, 'neq', String(val));
        } else if (op === 'in' && Array.isArray(val) && val.length > 0) {
          query = query.in(`data->>${safeField}`, val.map(String));
        } else if (op === 'array-contains' && (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean')) {
          query = query.contains('data', { [safeField]: [val] });
        }
      }
    }

    const { data, error } = await query.limit(Math.min(Number(limit) || 50, 150));

    if (error) {
      console.warn(`[Supabase Proxy] Server query notice in ${table}:`, error.message);
      return res.status(500).json({ success: false, error: error.message });
    }

    return res.json({ success: true, data: data || [] });
  } catch (err: any) {
    console.error('[Supabase Proxy] Exception during server query:', err?.message || err);
    return res.status(500).json({ success: false, error: err?.message || 'Server error' });
  }
});

// Resilient server-side delete proxy
supabaseRouter.post('/delete', async (req: Request, res: Response) => {
  try {
    const { table, docId } = req.body;
    if (!table || !docId) {
      return res.status(400).json({ success: false, error: 'Missing table or docId' });
    }

    const { error } = await supabaseAdmin.from(table).delete().eq('id', docId);

    if (error) {
      console.warn(`[Supabase Proxy] Server delete notice in ${table}/${docId}:`, error.message);
      return res.status(500).json({ success: false, error: error.message });
    }

    return res.json({ success: true });
  } catch (err: any) {
    console.error('[Supabase Proxy] Exception during server delete:', err?.message || err);
    return res.status(500).json({ success: false, error: err?.message || 'Server error' });
  }
});
