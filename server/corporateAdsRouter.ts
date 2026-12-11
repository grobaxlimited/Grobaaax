import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import {
  supabaseAdmin,
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
} from '../src/lib/supabase';
import { optionalAuth, requireAuth } from './utils/authMiddleware';
import {
  getSecretKey,
  getPublicKey,
  getPaystackBaseUrl,
  safePaystackFetch,
} from './paystackCore';

export const corporateAdsRouter = Router();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_CREATIVE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_DOC_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const COMPANY_STATUSES = new Set(['Pending', 'Approved', 'Rejected', 'Suspended']);
const CAMPAIGN_STATUSES = new Set([
  'Draft',
  'Pending Review',
  'Approved',
  'Rejected',
  'Active',
  'Paused',
  'Expired',
  'Suspended',
]);
const SPONSOR_TICKER_MODES = new Set(['none', 'included', 'required', 'optional_upgrade']);
const TICKER_EVENT_TYPES = new Set(['bar_impression', 'bar_click', 'detail_view', 'website_click']);

const CORPORATE_ACCOUNT_COLUMNS =
  'id, auth_user_id, account_type, company_name, brand_name, logo_url, brand_highlight_color, industry, registration_number, website, description, contact_name, official_email, phone, address, country, state, supporting_document_url, supporting_document_name, status, admin_feedback, reviewed_by, reviewer_name, reviewed_at, created_at, updated_at';
const CORPORATE_PLAN_COLUMNS =
  'id, name, description, monthly_price_naira, currency, duration_days, max_active_campaigns, campaign_duration_days, placement_eligibility, sponsor_ticker_mode, max_ticker_campaigns, ticker_campaign_duration_days, ticker_upgrade_price_naira, features, is_active, sort_order, created_at, updated_at';
const CORPORATE_SUBSCRIPTION_COLUMNS =
  'id, company_id, plan_id, payment_id, payment_reference, plan_name_snapshot, monthly_price_snapshot, duration_days_snapshot, max_active_campaigns_snapshot, campaign_duration_days_snapshot, placement_eligibility_snapshot, sponsor_ticker_mode_snapshot, max_ticker_campaigns_snapshot, ticker_campaign_duration_days_snapshot, ticker_upgrade_price_snapshot, ticker_upgrade_active, ticker_upgrade_payment_id, status, start_date, expiry_date, created_at, updated_at';
const CORPORATE_PAYMENT_COLUMNS =
  'id, company_id, subscription_id, plan_id, plan_name_snapshot, purchase_type, reference, receipt_number, amount_naira, currency, status, channel, gateway_response, paid_at, verified_at, created_at, updated_at';
const CORPORATE_CAMPAIGN_COLUMNS =
  'id, company_id, subscription_id, campaign_name, headline, ad_text, creative_image_url, destination_url, cta_label, placement_type, requested_duration_days, brand_highlight_color, status, admin_feedback, rejection_reason, reviewed_by, reviewer_name, reviewed_at, start_date, expiry_date, impressions_count, clicks_count, last_served_at, created_at, updated_at';
const CORPORATE_TICKER_COLUMNS =
  'id, company_id, subscription_id, campaign_name, ticker_message, headline, full_description, cta_label, destination_url, requested_duration_days, brand_highlight_color, status, admin_feedback, rejection_reason, reviewed_by, reviewer_name, reviewed_at, start_date, expiry_date, impressions_count, bar_clicks_count, detail_views_count, website_clicks_count, last_served_at, created_at, updated_at';
const CORPORATE_AUDIT_COLUMNS =
  'id, actor_user_id, actor_name, actor_role, action, target_type, target_id, details, created_at';

declare global {
  namespace Express {
    interface Request {
      corporateCompany?: any | null;
      corporateAuthUid?: string | null;
    }
  }
}

function createStatelessSupabaseClient() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization || '';
  if (header.toLowerCase().startsWith('bearer ')) {
    return header.slice(7).trim();
  }
  return '';
}

function sanitizeHttpUrl(rawUrl: string): string | null {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeHexColor(rawColor: any): string | null {
  const cleaned = String(rawColor || '').trim();
  if (!cleaned) return null;
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = cleaned[1];
    const g = cleaned[2];
    const b = cleaned[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return null;
}

async function dispatchCorporateAdminNotification(params: {
  title: string;
  message: string;
  actionUrl?: string;
}) {
  try {
    const id = `notif_corp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();
    await supabaseAdmin.from('notifications').upsert(
      {
        id,
        data: {
          id,
          title: params.title,
          message: params.message,
          type: 'system',
          targetRole: 'admin',
          targetUserId: null,
          userId: null,
          actionUrl: params.actionUrl || '/admin?tab=corporate_ads',
          isRead: false,
          createdAt: nowIso,
          timestamp: nowIso,
        },
        updated_at: nowIso,
      },
      { onConflict: 'id' }
    );
  } catch (err) {
    console.warn('[CorporateAds] Admin notification dispatch notice:', err);
  }
}

function mapCompanyRow(row: any, extra?: { accountSource?: 'external_signup' | 'grobaax_user' }) {
  if (!row) return null;
  return {
    id: row.id,
    authUserId: row.auth_user_id,
    accountType: row.account_type,
    accountSource: extra?.accountSource || 'external_signup',
    companyName: row.company_name,
    brandName: row.brand_name,
    logoUrl: row.logo_url || '',
    brandHighlightColor: sanitizeHexColor(row.brand_highlight_color) || '#2563EB',
    industry: row.industry,
    registrationNumber: row.registration_number || '',
    website: row.website || '',
    description: row.description || '',
    contactName: row.contact_name,
    officialEmail: row.official_email,
    phone: row.phone,
    address: row.address,
    country: row.country,
    state: row.state,
    supportingDocumentUrl: row.supporting_document_url || '',
    supportingDocumentName: row.supporting_document_name || '',
    status: row.status,
    adminFeedback: row.admin_feedback || '',
    reviewedBy: row.reviewed_by || null,
    reviewerName: row.reviewer_name || null,
    reviewedAt: row.reviewed_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPlanRow(row: any) {
  if (!row) return null;
  const tickerMode = SPONSOR_TICKER_MODES.has(row.sponsor_ticker_mode)
    ? row.sponsor_ticker_mode
    : 'none';
  return {
    id: row.id,
    name: row.name,
    description: row.description || '',
    monthlyPriceNaira: Number(row.monthly_price_naira || 0),
    currency: row.currency || 'NGN',
    durationDays: Number(row.duration_days || 30),
    maxActiveCampaigns: Number(row.max_active_campaigns || 1),
    campaignDurationDays: Number(row.campaign_duration_days || 30),
    placementEligibility: Array.isArray(row.placement_eligibility)
      ? row.placement_eligibility
      : ['school_blog_article_footer'],
    sponsorTickerMode: tickerMode,
    maxTickerCampaigns: Number(row.max_ticker_campaigns || 0),
    tickerCampaignDurationDays: Number(row.ticker_campaign_duration_days || 30),
    tickerUpgradePriceNaira: Number(row.ticker_upgrade_price_naira || 0),
    features: Array.isArray(row.features) ? row.features : [],
    isActive: Boolean(row.is_active),
    sortOrder: Number(row.sort_order || 1),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSubscriptionRow(row: any) {
  if (!row) return null;
  const tickerMode = SPONSOR_TICKER_MODES.has(row.sponsor_ticker_mode_snapshot)
    ? row.sponsor_ticker_mode_snapshot
    : 'none';
  return {
    id: row.id,
    companyId: row.company_id,
    planId: row.plan_id,
    paymentId: row.payment_id || null,
    paymentReference: row.payment_reference,
    planNameSnapshot: row.plan_name_snapshot,
    monthlyPriceSnapshot: Number(row.monthly_price_snapshot || 0),
    durationDaysSnapshot: Number(row.duration_days_snapshot || 30),
    maxActiveCampaignsSnapshot: Number(row.max_active_campaigns_snapshot || 1),
    campaignDurationDaysSnapshot: Number(row.campaign_duration_days_snapshot || 30),
    placementEligibilitySnapshot: Array.isArray(row.placement_eligibility_snapshot)
      ? row.placement_eligibility_snapshot
      : ['school_blog_article_footer'],
    sponsorTickerModeSnapshot: tickerMode,
    maxTickerCampaignsSnapshot: Number(row.max_ticker_campaigns_snapshot || 0),
    tickerCampaignDurationDaysSnapshot: Number(row.ticker_campaign_duration_days_snapshot || 30),
    tickerUpgradePriceSnapshot: Number(row.ticker_upgrade_price_snapshot || 0),
    tickerUpgradeActive: Boolean(row.ticker_upgrade_active),
    tickerUpgradePaymentId: row.ticker_upgrade_payment_id || null,
    status: row.status,
    startDate: row.start_date,
    expiryDate: row.expiry_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPaymentRow(row: any) {
  if (!row) return null;
  return {
    id: row.id,
    companyId: row.company_id,
    subscriptionId: row.subscription_id || null,
    planId: row.plan_id,
    planNameSnapshot: row.plan_name_snapshot || '',
    purchaseType: row.purchase_type || 'plan_subscription',
    reference: row.reference,
    receiptNumber: row.receipt_number || null,
    amountNaira: Number(row.amount_naira || 0),
    currency: row.currency || 'NGN',
    status: row.status,
    channel: row.channel || 'paystack',
    gatewayResponse: row.gateway_response || '',
    paidAt: row.paid_at || null,
    verifiedAt: row.verified_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCampaignRow(row: any, company?: any) {
  if (!row) return null;
  const impressions = Number(row.impressions_count || 0);
  const clicks = Number(row.clicks_count || 0);
  const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
  const resolvedColor =
    sanitizeHexColor(row.brand_highlight_color) ||
    sanitizeHexColor(company?.brand_highlight_color) ||
    sanitizeHexColor(row.corporate_accounts?.brand_highlight_color) ||
    '#2563EB';
  return {
    id: row.id,
    companyId: row.company_id,
    companyName: company?.company_name || row.corporate_accounts?.company_name || '',
    brandName: company?.brand_name || row.corporate_accounts?.brand_name || '',
    logoUrl: company?.logo_url || row.corporate_accounts?.logo_url || '',
    brandHighlightColor: resolvedColor,
    companyStatus: company?.status || row.corporate_accounts?.status || '',
    subscriptionId: row.subscription_id || null,
    campaignName: row.campaign_name,
    headline: row.headline,
    adText: row.ad_text,
    creativeImageUrl: row.creative_image_url,
    destinationUrl: row.destination_url,
    ctaLabel: row.cta_label || 'Learn More',
    placementType: row.placement_type || 'school_blog_article_footer',
    requestedDurationDays: Number(row.requested_duration_days || 30),
    status: row.status,
    adminFeedback: row.admin_feedback || '',
    rejectionReason: row.rejection_reason || '',
    reviewedBy: row.reviewed_by || null,
    reviewerName: row.reviewer_name || null,
    reviewedAt: row.reviewed_at || null,
    startDate: row.start_date || null,
    expiryDate: row.expiry_date || null,
    impressionsCount: impressions,
    clicksCount: clicks,
    ctr,
    lastServedAt: row.last_served_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapTickerCampaignRow(row: any, company?: any) {
  if (!row) return null;
  const barImpressions = Number(row.impressions_count ?? row.bar_impressions_count ?? 0);
  const barClicks = Number(row.bar_clicks_count || 0);
  const detailViews = Number(row.detail_views_count || 0);
  const websiteClicks = Number(row.website_clicks_count || 0);
  const websiteCtr =
    barImpressions > 0 ? Number(((websiteClicks / barImpressions) * 100).toFixed(2)) : 0;
  const resolvedColor =
    sanitizeHexColor(row.brand_highlight_color) ||
    sanitizeHexColor(company?.brand_highlight_color) ||
    sanitizeHexColor(row.corporate_accounts?.brand_highlight_color) ||
    '#2563EB';
  return {
    id: row.id,
    companyId: row.company_id,
    companyName: company?.company_name || row.corporate_accounts?.company_name || '',
    brandName: company?.brand_name || row.corporate_accounts?.brand_name || '',
    logoUrl: company?.logo_url || row.corporate_accounts?.logo_url || '',
    brandHighlightColor: resolvedColor,
    companyStatus: company?.status || row.corporate_accounts?.status || '',
    subscriptionId: row.subscription_id || null,
    campaignName: row.campaign_name,
    shortMessage: row.ticker_message ?? row.short_message ?? '',
    headline: row.headline,
    fullDescription: row.full_description,
    ctaLabel: row.cta_label || 'Learn More',
    destinationUrl: row.destination_url,
    requestedDurationDays: Number(row.requested_duration_days || 30),
    status: row.status,
    adminFeedback: row.admin_feedback || '',
    rejectionReason: row.rejection_reason || '',
    reviewedBy: row.reviewed_by || null,
    reviewerName: row.reviewer_name || null,
    reviewedAt: row.reviewed_at || null,
    startDate: row.start_date || null,
    expiryDate: row.expiry_date || null,
    barImpressionsCount: barImpressions,
    barClicksCount: barClicks,
    detailViewsCount: detailViews,
    websiteClicksCount: websiteClicks,
    websiteCtr,
    lastServedAt: row.last_served_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isSubscriptionTickerEligible(sub: any): boolean {
  if (!sub || sub.status !== 'active') return false;
  if (sub.expiry_date && new Date(sub.expiry_date).getTime() <= Date.now()) return false;
  const mode = sub.sponsor_ticker_mode_snapshot || 'none';
  const maxTickers = Number(sub.max_ticker_campaigns_snapshot || 0);
  if (maxTickers < 1) return false;
  if (mode === 'included' || mode === 'required') return true;
  if (mode === 'optional_upgrade' && Boolean(sub.ticker_upgrade_active)) return true;
  return false;
}

async function expireOverdueRecords(companyId?: string) {
  const nowIso = new Date().toISOString();
  try {
    let subQ = supabaseAdmin
      .from('corporate_subscriptions')
      .update({ status: 'expired', updated_at: nowIso })
      .eq('status', 'active')
      .lte('expiry_date', nowIso);
    if (companyId) subQ = subQ.eq('company_id', companyId);
    await subQ;

    let campQ = supabaseAdmin
      .from('corporate_ad_campaigns')
      .update({ status: 'Expired', updated_at: nowIso })
      .in('status', ['Active', 'Paused', 'Approved'])
      .not('expiry_date', 'is', null)
      .lte('expiry_date', nowIso);
    if (companyId) campQ = campQ.eq('company_id', companyId);
    await campQ;

    let tickerQ = supabaseAdmin
      .from('corporate_ticker_campaigns')
      .update({ status: 'Expired', updated_at: nowIso })
      .in('status', ['Active', 'Paused', 'Approved'])
      .not('expiry_date', 'is', null)
      .lte('expiry_date', nowIso);
    if (companyId) tickerQ = tickerQ.eq('company_id', companyId);
    await tickerQ;
  } catch (err) {
    console.warn('[CorporateAds] Expiry sweep notice:', err);
  }
}

async function getActiveSubscriptionForCompany(companyId: string) {
  await expireOverdueRecords(companyId);
  const nowIso = new Date().toISOString();
  const { data } = await supabaseAdmin
    .from('corporate_subscriptions')
    .select(CORPORATE_SUBSCRIPTION_COLUMNS)
    .eq('company_id', companyId)
    .eq('status', 'active')
    .gt('expiry_date', nowIso)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return data || null;
}

async function uploadDataUrlToBucket(params: {
  bucket: string;
  dataUrl: string;
  fileName: string;
  folder: string;
  allowedMimes: Set<string>;
}) {
  const { bucket, dataUrl, fileName, folder, allowedMimes } = params;
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
    throw new Error('Invalid file payload.');
  }
  const match = dataUrl.match(/^data:([a-zA-Z0-9.+\-\/]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Malformed base64 file data URL.');
  }
  const mimeType = match[1].toLowerCase();
  if (!allowedMimes.has(mimeType)) {
    throw new Error('Unsupported file format.');
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error('File must be under 5MB.');
  }

  const extMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'application/pdf': 'pdf',
  };
  const ext = extMap[mimeType] || 'bin';
  const safeBase = String(fileName || 'file')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 48);
  const storagePath = `${folder}/${Date.now()}_${safeBase}.${ext}`;

  const { error: uploadErr } = await supabaseAdmin.storage
    .from(bucket)
    .upload(storagePath, buffer, {
      contentType: mimeType,
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadErr) {
    throw new Error(`Storage upload failed: ${uploadErr.message}`);
  }

  if (bucket === 'corporate-ad-media') {
    const { data: pubData } = supabaseAdmin.storage.from(bucket).getPublicUrl(storagePath);
    return { path: storagePath, url: pubData.publicUrl };
  }
  return { path: storagePath, url: storagePath };
}

async function logCorporateAudit(params: {
  actorUserId: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: any;
}) {
  try {
    await supabaseAdmin.from('corporate_ad_audit_logs').insert({
      actor_user_id: params.actorUserId,
      actor_name: params.actorName,
      actor_role: params.actorRole,
      action: params.action,
      target_type: params.targetType,
      target_id: params.targetId,
      details: params.details || {},
    });
  } catch (err) {
    console.warn('[CorporateAds] Audit log notice:', err);
  }
}

function buildViewerKey(req: Request, uid?: string | null): string {
  if (uid) return `u:${uid}`;
  const forwarded = req.headers['x-forwarded-for'];
  const ip =
    (Array.isArray(forwarded) ? forwarded[0] : String(forwarded || ''))
      .split(',')[0]
      .trim() ||
    req.ip ||
    'unknown';
  const ua = String(req.headers['user-agent'] || '').slice(0, 140);
  const hash = crypto
    .createHash('sha256')
    .update(`${ip}|${ua}|corp_ad_viewer`)
    .digest('hex')
    .slice(0, 24);
  return `g:${hash}`;
}

/**
 * Corporate advertiser JWT verification middleware.
 * Ensures caller has a valid Supabase Auth session AND a matching corporate_accounts row
 * (rejecting student accounts cleanly).
 */
async function requireCorporateAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Corporate authentication required. Please log in to continue.',
      });
    }

    const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !authData?.user) {
      return res.status(401).json({
        success: false,
        error: 'Session expired or invalid. Please log in again.',
      });
    }

    const uid = authData.user.id;
    const { data: company, error: compErr } = await supabaseAdmin
      .from('corporate_accounts')
      .select(CORPORATE_ACCOUNT_COLUMNS)
      .eq('auth_user_id', uid)
      .maybeSingle();

    if (compErr || !company) {
      return res.status(403).json({
        success: false,
        code: 'NOT_CORPORATE_ACCOUNT',
        error:
          'This account is not a registered Corporate Advertiser account. Student accounts cannot access the Corporate Portal.',
      });
    }

    req.corporateAuthUid = uid;
    req.corporateCompany = company;
    return next();
  } catch (err: any) {
    return res.status(401).json({
      success: false,
      error: err?.message || 'Corporate authentication failed.',
    });
  }
}

/**
 * Admin authorization for Corporate Advertising management.
 */
async function requireCorporateAdmin(req: Request, res: Response, next: NextFunction) {
  return requireAuth(req, res, () => {
    const u = req.authUser;
    const allowed = Boolean(
      u?.isAdmin || u?.isSuperAdmin || u?.managerRole === 'SPONSORSHIP_AD_MANAGER'
    );
    if (!allowed) {
      return res.status(403).json({
        success: false,
        error: 'Administrator or Sponsorship Manager privileges required.',
      });
    }
    return next();
  });
}

// ============================================================================
// 1. PUBLIC ENDPOINTS (PLANS, AD SERVING, IMPRESSION & CLICK TRACKING)
// ============================================================================

corporateAdsRouter.get('/plans', async (_req: Request, res: Response) => {
  try {
    res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=300');
    const { data, error } = await supabaseAdmin
      .from('corporate_subscription_plans')
      .select(CORPORATE_PLAN_COLUMNS)
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('monthly_price_naira', { ascending: true })
      .limit(30);

    if (error) {
      return res.status(500).json({ success: false, error: error.message });
    }

    return res.json({
      success: true,
      plans: (data || []).map(mapPlanRow),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Automatic School Blog Footer Advertisement Selection & Fair Rotation
corporateAdsRouter.get('/serve-ad', async (req: Request, res: Response) => {
  try {
    await expireOverdueRecords();
    const nowIso = new Date().toISOString();

    const { data: candidates, error } = await supabaseAdmin
      .from('corporate_ad_campaigns')
      .select(
        'id, company_id, headline, ad_text, creative_image_url, destination_url, cta_label, placement_type, brand_highlight_color, start_date, expiry_date, corporate_accounts!inner(id, company_name, brand_name, status, logo_url, brand_highlight_color), corporate_subscriptions!inner(id, status, start_date, expiry_date, max_active_campaigns_snapshot, placement_eligibility_snapshot)'
      )
      .eq('status', 'Active')
      .eq('corporate_accounts.status', 'Approved')
      .eq('corporate_subscriptions.status', 'active')
      .gt('corporate_subscriptions.expiry_date', nowIso)
      .lte('corporate_subscriptions.start_date', nowIso)
      .order('last_served_at', { ascending: true, nullsFirst: true })
      .order('created_at', { ascending: true })
      .limit(20);

    if (error) {
      console.warn('[CorporateAds] serve-ad query notice:', error.message);
      return res.json({ success: true, ad: null });
    }

    const articleSeed = String(req.query.articleId || '');
    const eligible = (candidates || []).filter((c: any) => {
      if (c.start_date && new Date(c.start_date).getTime() > Date.now()) return false;
      if (c.expiry_date && new Date(c.expiry_date).getTime() <= Date.now()) return false;
      const placements: string[] = Array.isArray(c.corporate_subscriptions?.placement_eligibility_snapshot)
        ? c.corporate_subscriptions.placement_eligibility_snapshot
        : ['school_blog_article_footer'];
      if (
        !placements.includes('school_blog_article_footer') &&
        !placements.includes('all') &&
        !placements.includes(c.placement_type)
      ) {
        return false;
      }
      return true;
    });

    if (eligible.length === 0) {
      return res.json({ success: true, ad: null });
    }

    const selected: any = eligible[0];
    const corpAccount = Array.isArray(selected.corporate_accounts)
      ? selected.corporate_accounts[0]
      : selected.corporate_accounts;

    await supabaseAdmin
      .from('corporate_ad_campaigns')
      .update({ last_served_at: nowIso })
      .eq('id', selected.id);

    const resolvedColor =
      sanitizeHexColor(selected.brand_highlight_color) ||
      sanitizeHexColor(corpAccount?.brand_highlight_color) ||
      '#2563EB';

    // Return ONLY safe public ad creative fields (no private corporate data)
    return res.json({
      success: true,
      articleId: articleSeed || undefined,
      ad: {
        campaignId: selected.id,
        brandName: corpAccount?.brand_name || corpAccount?.company_name || 'Sponsored Partner',
        companyName: corpAccount?.company_name || '',
        logoUrl: corpAccount?.logo_url || '',
        brandHighlightColor: resolvedColor,
        headline: selected.headline,
        adText: selected.ad_text,
        creativeImageUrl: selected.creative_image_url,
        destinationUrl: selected.destination_url,
        ctaLabel: selected.cta_label || 'Learn More',
        placementType: selected.placement_type || 'school_blog_article_footer',
      },
    });
  } catch (err: any) {
    console.warn('[CorporateAds] serve-ad error:', err);
    return res.json({ success: true, ad: null });
  }
});

// Backend-controlled Deduplicated Impression Recording
corporateAdsRouter.post(
  '/ads/:campaignId/impression',
  optionalAuth,
  async (req: Request, res: Response) => {
    try {
      const { campaignId } = req.params;
      if (!UUID_RE.test(campaignId || '')) {
        return res.status(400).json({ success: false, error: 'Invalid campaign ID.' });
      }
      const articleId = String(req.body?.articleId || 'general').slice(0, 100);
      const institutionId = String(req.body?.institutionId || '').slice(0, 100);

      const { data: camp } = await supabaseAdmin
        .from('corporate_ad_campaigns')
        .select('id, company_id, status, impressions_count, expiry_date')
        .eq('id', campaignId)
        .maybeSingle();

      if (!camp || camp.status !== 'Active') {
        return res.json({ success: false, recorded: false });
      }
      if (camp.expiry_date && new Date(camp.expiry_date).getTime() <= Date.now()) {
        return res.json({ success: false, recorded: false });
      }

      const viewerKey = buildViewerKey(req, req.authUser?.id);
      // 30-minute deduplication window per viewer + article + campaign
      const impressionBucket = `b30m_${Math.floor(Date.now() / (30 * 60 * 1000))}`;

      const { error: insertErr } = await supabaseAdmin
        .from('corporate_ad_impressions')
        .insert({
          campaign_id: camp.id,
          company_id: camp.company_id,
          article_id: articleId,
          institution_id: institutionId,
          viewer_key: viewerKey,
          impression_bucket: impressionBucket,
        });

      if (insertErr) {
        // Unique constraint collision = duplicate impression within window; ignore safely
        return res.json({ success: true, recorded: false, deduplicated: true });
      }

      const nextCount = Number(camp.impressions_count || 0) + 1;
      await supabaseAdmin
        .from('corporate_ad_campaigns')
        .update({ impressions_count: nextCount })
        .eq('id', camp.id);

      return res.json({ success: true, recorded: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

// Backend-controlled Deduplicated Click Recording (Never increments impressions)
corporateAdsRouter.post(
  '/ads/:campaignId/click',
  optionalAuth,
  async (req: Request, res: Response) => {
    try {
      const { campaignId } = req.params;
      if (!UUID_RE.test(campaignId || '')) {
        return res.status(400).json({ success: false, error: 'Invalid campaign ID.' });
      }
      const articleId = String(req.body?.articleId || 'general').slice(0, 100);
      const institutionId = String(req.body?.institutionId || '').slice(0, 100);

      const { data: camp } = await supabaseAdmin
        .from('corporate_ad_campaigns')
        .select('id, company_id, status, destination_url, clicks_count, expiry_date')
        .eq('id', campaignId)
        .maybeSingle();

      if (!camp || camp.status !== 'Active') {
        return res.status(404).json({ success: false, error: 'Active campaign not found.' });
      }

      const viewerKey = buildViewerKey(req, req.authUser?.id);
      // 5-minute click deduplication window per viewer + article + campaign
      const clickBucket = `c5m_${Math.floor(Date.now() / (5 * 60 * 1000))}`;

      const { error: insertErr } = await supabaseAdmin
        .from('corporate_ad_clicks')
        .insert({
          campaign_id: camp.id,
          company_id: camp.company_id,
          article_id: articleId,
          institution_id: institutionId,
          viewer_key: viewerKey,
          click_bucket: clickBucket,
        });

      if (!insertErr) {
        const nextCount = Number(camp.clicks_count || 0) + 1;
        await supabaseAdmin
          .from('corporate_ad_campaigns')
          .update({ clicks_count: nextCount })
          .eq('id', camp.id);
      }

      return res.json({
        success: true,
        recorded: !insertErr,
        destinationUrl: camp.destination_url,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

// Public Sponsor Ticker Serving (Fair Multi-Company Rotation, Approved & Active Only)
corporateAdsRouter.get('/ticker/active', async (_req: Request, res: Response) => {
  try {
    res.setHeader('Cache-Control', 'public, max-age=45, stale-while-revalidate=120');
    await expireOverdueRecords();
    const nowIso = new Date().toISOString();

    const { data: candidates, error } = await supabaseAdmin
      .from('corporate_ticker_campaigns')
      .select(
        'id, company_id, ticker_message, headline, full_description, cta_label, destination_url, brand_highlight_color, start_date, expiry_date, corporate_accounts!inner(id, company_name, brand_name, status, logo_url, brand_highlight_color), corporate_subscriptions!inner(id, status, start_date, expiry_date, sponsor_ticker_mode_snapshot, max_ticker_campaigns_snapshot, ticker_upgrade_active)'
      )
      .eq('status', 'Active')
      .eq('corporate_accounts.status', 'Approved')
      .eq('corporate_subscriptions.status', 'active')
      .gt('corporate_subscriptions.expiry_date', nowIso)
      .lte('corporate_subscriptions.start_date', nowIso)
      .order('last_served_at', { ascending: true, nullsFirst: true })
      .order('created_at', { ascending: true })
      .limit(40);

    if (error) {
      console.warn('[CorporateAds] ticker/active query notice:', error.message);
      return res.json({ success: true, items: [] });
    }

    const nowMs = Date.now();
    const eligible = (candidates || []).filter((c: any) => {
      if (c.start_date && new Date(c.start_date).getTime() > nowMs) return false;
      if (c.expiry_date && new Date(c.expiry_date).getTime() <= nowMs) return false;
      return isSubscriptionTickerEligible(c.corporate_subscriptions);
    });

    // Fair round-robin interleaving across distinct companies so no single brand dominates
    const byCompany = new Map<string, any[]>();
    for (const row of eligible) {
      const list = byCompany.get(row.company_id) || [];
      list.push(row);
      byCompany.set(row.company_id, list);
    }

    const interleaved: any[] = [];
    const queues = Array.from(byCompany.values());
    let added = true;
    while (added && interleaved.length < 30) {
      added = false;
      for (const q of queues) {
        if (q.length > 0 && interleaved.length < 30) {
          interleaved.push(q.shift());
          added = true;
        }
      }
    }

    // Return ONLY safe public advertising display fields (logo is rendered in Advertiser Details popup; scrolling bar stays text-only)
    const items = interleaved.map((c: any) => ({
      tickerId: c.id,
      companyId: c.company_id,
      brandName: c.corporate_accounts?.brand_name || c.corporate_accounts?.company_name || 'Partner',
      companyName: c.corporate_accounts?.company_name || '',
      logoUrl: c.corporate_accounts?.logo_url || '',
      brandHighlightColor:
        sanitizeHexColor(c.brand_highlight_color) ||
        sanitizeHexColor(c.corporate_accounts?.brand_highlight_color) ||
        '#2563EB',
      shortMessage: c.ticker_message ?? c.short_message ?? '',
      headline: c.headline,
      fullDescription: c.full_description,
      ctaLabel: c.cta_label || 'Learn More',
      destinationUrl: c.destination_url,
    }));

    return res.json({ success: true, items });
  } catch (err: any) {
    console.warn('[CorporateAds] ticker/active error:', err);
    return res.json({ success: true, items: [] });
  }
});

// Public Deduplicated Sponsor Ticker Analytics (Isolated from Footer Ads)
corporateAdsRouter.post(
  '/ticker/events',
  optionalAuth,
  async (req: Request, res: Response) => {
    try {
      const { eventType, tickerId, tickerIds } = req.body || {};
      if (!TICKER_EVENT_TYPES.has(String(eventType))) {
        return res.status(400).json({ success: false, error: 'Unsupported ticker event type.' });
      }

      const rawIds: string[] = Array.isArray(tickerIds)
        ? tickerIds.map((id) => String(id))
        : tickerId
        ? [String(tickerId)]
        : [];
      const uniqueIds = Array.from(new Set(rawIds.filter((id) => UUID_RE.test(id)))).slice(0, 30);

      if (uniqueIds.length === 0) {
        return res.json({ success: true, recordedCount: 0 });
      }

      const { data: activeRows } = await supabaseAdmin
        .from('corporate_ticker_campaigns')
        .select(
          'id, company_id, status, expiry_date, destination_url, impressions_count, bar_clicks_count, detail_views_count, website_clicks_count'
        )
        .in('id', uniqueIds)
        .eq('status', 'Active');

      const viewerKey = buildViewerKey(req, req.authUser?.id);
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();

      const bucketMap: Record<string, string> = {
        bar_impression: `tbi30m_${Math.floor(nowMs / (30 * 60 * 1000))}`,
        bar_click: `tbc1m_${Math.floor(nowMs / (60 * 1000))}`,
        detail_view: `tdv5m_${Math.floor(nowMs / (5 * 60 * 1000))}`,
        website_click: `twc5m_${Math.floor(nowMs / (5 * 60 * 1000))}`,
      };
      const eventBucket = bucketMap[String(eventType)];

      let recordedCount = 0;
      let destinationUrl = '';

      for (const row of activeRows || []) {
        if (row.expiry_date && new Date(row.expiry_date).getTime() <= nowMs) continue;
        destinationUrl = row.destination_url || destinationUrl;

        const { error: insertErr } = await supabaseAdmin
          .from('corporate_ticker_events')
          .insert({
            campaign_id: row.id,
            company_id: row.company_id,
            event_type: String(eventType),
            viewer_key: viewerKey,
            event_bucket: eventBucket,
          });

        if (insertErr) continue;
        recordedCount += 1;

        const updates: Record<string, any> = {};
        if (eventType === 'bar_impression') {
          updates.impressions_count = Number(row.impressions_count || 0) + 1;
          updates.last_served_at = nowIso;
        } else if (eventType === 'bar_click') {
          updates.bar_clicks_count = Number(row.bar_clicks_count || 0) + 1;
        } else if (eventType === 'detail_view') {
          updates.detail_views_count = Number(row.detail_views_count || 0) + 1;
        } else if (eventType === 'website_click') {
          updates.website_clicks_count = Number(row.website_clicks_count || 0) + 1;
        }

        await supabaseAdmin
          .from('corporate_ticker_campaigns')
          .update(updates)
          .eq('id', row.id);
      }

      return res.json({
        success: true,
        recordedCount,
        destinationUrl: eventType === 'website_click' ? destinationUrl : undefined,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

// ============================================================================
// 2. CORPORATE AUTHENTICATION & APPLICATION REGISTRATION
// ============================================================================

corporateAdsRouter.post('/auth/register', async (req: Request, res: Response) => {
  let createdAuthUserId: string | null = null;
  let wasNewlyCreatedAuthUser = false;
  try {
    const {
      companyName,
      brandName,
      industry,
      registrationNumber = '',
      website = '',
      description,
      contactName,
      officialEmail,
      phone,
      address,
      country,
      state,
      password,
      supportingDocument,
      brandHighlightColor,
      companyLogo,
    } = req.body || {};

    const requiredFields: Array<[string, any]> = [
      ['Registered company name', companyName],
      ['Brand / business name', brandName],
      ['Industry / category', industry],
      ['Company description', description],
      ["Contact person's name", contactName],
      ['Email address', officialEmail],
      ['Business phone number', phone],
      ['Business address', address],
      ['Country', country],
      ['State', state],
    ];
    for (const [label, val] of requiredFields) {
      if (!val || String(val).trim().length < 2) {
        return res.status(400).json({
          success: false,
          error: `${label} is required.`,
        });
      }
    }

    const cleanEmail = String(officialEmail).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a valid email address (personal or business email).',
      });
    }

    if (!password || String(password).length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters long.',
      });
    }

    let normalizedWebsite = '';
    if (website && String(website).trim()) {
      const checked = sanitizeHttpUrl(website);
      if (!checked) {
        return res.status(400).json({
          success: false,
          error: 'Please enter a valid company website URL (e.g., https://company.com).',
        });
      }
      normalizedWebsite = checked;
    }

    // Check if email already has a Corporate Advertiser account
    const { data: existingCorp } = await supabaseAdmin
      .from('corporate_accounts')
      .select('id')
      .ilike('official_email', cleanEmail)
      .maybeSingle();

    if (existingCorp) {
      return res.status(409).json({
        success: false,
        error:
          'A Corporate Advertising account already exists for this email address. Please sign in at Company Login.',
      });
    }

    // Create dedicated corporate identity in Supabase Auth (personal or business email accepted)
    const { data: createdAuth, error: createAuthErr } =
      await supabaseAdmin.auth.admin.createUser({
        email: cleanEmail,
        password: String(password),
        email_confirm: true,
        user_metadata: {
          account_type: 'corporate_advertiser',
          company_name: String(companyName).trim(),
          brand_name: String(brandName).trim(),
          full_name: String(contactName).trim(),
        },
      });

    if (createAuthErr || !createdAuth?.user) {
      const msg = createAuthErr?.message || 'Unable to register email address.';
      const isExists =
        msg.toLowerCase().includes('already') || msg.toLowerCase().includes('registered');

      if (!isExists) {
        return res.status(400).json({ success: false, error: msg });
      }

      // If this normal email already exists in Supabase Auth (e.g., an existing Grobaax user
      // who wants to use their normal Gmail to run a corporate advertiser account), allow them
      // to link a corporate profile securely when their existing password matches.
      const anonCheckClient = createStatelessSupabaseClient();
      const { data: existingSignIn } = await anonCheckClient.auth.signInWithPassword({
        email: cleanEmail,
        password: String(password),
      });

      if (!existingSignIn?.user) {
        return res.status(409).json({
          success: false,
          error:
            'This email address is already registered on Grobaax. Enter that account’s current password to apply with this email, or use a different email address.',
        });
      }

      const { data: linkedCorp } = await supabaseAdmin
        .from('corporate_accounts')
        .select('id')
        .eq('auth_user_id', existingSignIn.user.id)
        .maybeSingle();

      if (linkedCorp) {
        return res.status(409).json({
          success: false,
          error:
            'A Corporate Advertising account is already linked to this email. Please sign in at Company Login.',
        });
      }

      createdAuthUserId = existingSignIn.user.id;
      wasNewlyCreatedAuthUser = false;
    } else {
      createdAuthUserId = createdAuth.user.id;
      wasNewlyCreatedAuthUser = true;
    }

    let supportingDocPath = '';
    let supportingDocName = '';
    if (supportingDocument?.dataUrl) {
      const uploaded = await uploadDataUrlToBucket({
        bucket: 'corporate-verification-docs',
        dataUrl: supportingDocument.dataUrl,
        fileName: supportingDocument.fileName || 'verification_doc',
        folder: createdAuthUserId,
        allowedMimes: ALLOWED_DOC_MIME,
      });
      supportingDocPath = uploaded.path;
      supportingDocName = String(supportingDocument.fileName || 'Supporting Document').slice(0, 120);
    }

    let uploadedLogoUrl = '';
    if (companyLogo?.dataUrl) {
      const uploadedLogo = await uploadDataUrlToBucket({
        bucket: 'corporate-ad-media',
        dataUrl: companyLogo.dataUrl,
        fileName: companyLogo.fileName || 'company_logo',
        folder: `${createdAuthUserId}/logo`,
        allowedMimes: ALLOWED_CREATIVE_MIME,
      });
      uploadedLogoUrl = uploadedLogo.url;
    }

    const cleanHighlightColor = sanitizeHexColor(brandHighlightColor) || '#2563EB';

    const { data: insertedCompany, error: insertErr } = await supabaseAdmin
      .from('corporate_accounts')
      .insert({
        auth_user_id: createdAuthUserId,
        account_type: 'corporate_advertiser',
        company_name: String(companyName).trim(),
        brand_name: String(brandName).trim(),
        logo_url: uploadedLogoUrl,
        brand_highlight_color: cleanHighlightColor,
        industry: String(industry).trim(),
        registration_number: String(registrationNumber || '').trim(),
        website: normalizedWebsite,
        description: String(description).trim(),
        contact_name: String(contactName).trim(),
        official_email: cleanEmail,
        phone: String(phone).trim(),
        address: String(address).trim(),
        country: String(country).trim(),
        state: String(state).trim(),
        supporting_document_url: supportingDocPath,
        supporting_document_name: supportingDocName,
        status: 'Pending',
      })
      .select(CORPORATE_ACCOUNT_COLUMNS)
      .single();

    if (insertErr || !insertedCompany) {
      if (wasNewlyCreatedAuthUser && createdAuthUserId) {
        await supabaseAdmin.auth.admin.deleteUser(createdAuthUserId).catch(() => {});
      }
      return res.status(500).json({
        success: false,
        error: insertErr?.message || 'Failed to save corporate application.',
      });
    }

    // Issue fresh session token via stateless signInWithPassword
    const anonClient = createStatelessSupabaseClient();
    const { data: signInData } = await anonClient.auth.signInWithPassword({
      email: cleanEmail,
      password: String(password),
    });

    await logCorporateAudit({
      actorUserId: insertedCompany.id,
      actorName: insertedCompany.company_name,
      actorRole: 'corporate_applicant',
      action: 'COMPANY_APPLICATION_SUBMITTED',
      targetType: 'corporate_account',
      targetId: insertedCompany.id,
      details: {
        companyName: insertedCompany.company_name,
        brandName: insertedCompany.brand_name,
        industry: insertedCompany.industry,
      },
    });

    await dispatchCorporateAdminNotification({
      title: 'New Corporate Advertiser Application',
      message: `${insertedCompany.brand_name || insertedCompany.company_name} (${insertedCompany.industry}) submitted a Corporate Advertising account application and awaits Admin review.`,
      actionUrl: '/admin?tab=corporate_ads',
    });

    return res.status(201).json({
      success: true,
      accessToken: signInData?.session?.access_token || '',
      refreshToken: signInData?.session?.refresh_token || '',
      company: mapCompanyRow(insertedCompany),
    });
  } catch (err: any) {
    if (wasNewlyCreatedAuthUser && createdAuthUserId) {
      await supabaseAdmin.auth.admin.deleteUser(createdAuthUserId).catch(() => {});
    }
    return res.status(500).json({
      success: false,
      error: err?.message || 'Failed to complete company application.',
    });
  }
});

corporateAdsRouter.post('/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email address and password are required.',
      });
    }

    const anonClient = createStatelessSupabaseClient();
    const { data: authData, error: authErr } = await anonClient.auth.signInWithPassword({
      email: cleanEmail,
      password: String(password),
    });

    if (authErr || !authData?.user || !authData?.session) {
      return res.status(401).json({
        success: false,
        error:
          'Invalid email address or password. Check your spelling or use Forgot Password to reset it.',
      });
    }

    const { data: company } = await supabaseAdmin
      .from('corporate_accounts')
      .select(CORPORATE_ACCOUNT_COLUMNS)
      .eq('auth_user_id', authData.user.id)
      .maybeSingle();

    if (!company) {
      // Valid existing Grobaax student/user login! Let them complete only the remaining company application fields.
      const { data: userRow } = await supabaseAdmin
        .from('users')
        .select('id, data')
        .eq('id', authData.user.id)
        .maybeSingle();

      const uData = userRow?.data || {};
      return res.json({
        success: true,
        requiresApplicationCompletion: true,
        accessToken: authData.session.access_token,
        refreshToken: authData.session.refresh_token,
        prefill: {
          officialEmail: authData.user.email || cleanEmail,
          contactName: uData.name || uData.fullName || authData.user.user_metadata?.full_name || '',
          phone: uData.phone || uData.phoneNumber || '',
        },
      });
    }

    return res.json({
      success: true,
      accessToken: authData.session.access_token,
      refreshToken: authData.session.refresh_token,
      company: mapCompanyRow(company),
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Company login failed.',
    });
  }
});

// Complete company application using an already-authenticated Grobaax student/user JWT (no new password needed)
corporateAdsRouter.post('/auth/complete-application', async (req: Request, res: Response) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Please sign in first before completing your Corporate Advertising application.',
      });
    }

    const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !authData?.user) {
      return res.status(401).json({
        success: false,
        error: 'Your session expired. Please sign in again to complete your application.',
      });
    }

    const authUid = authData.user.id;
    const cleanEmail = String(authData.user.email || req.body?.officialEmail || '')
      .trim()
      .toLowerCase();

    const { data: existingCorp } = await supabaseAdmin
      .from('corporate_accounts')
      .select('id')
      .eq('auth_user_id', authUid)
      .maybeSingle();

    if (existingCorp) {
      return res.status(409).json({
        success: false,
        error: 'A Corporate Advertising account is already linked to this login.',
      });
    }

    const {
      companyName,
      brandName,
      industry,
      registrationNumber = '',
      website = '',
      description,
      contactName,
      phone,
      address,
      country,
      state,
      supportingDocument,
      brandHighlightColor,
      companyLogo,
    } = req.body || {};

    const requiredFields: Array<[string, any]> = [
      ['Registered company name', companyName],
      ['Brand / business name', brandName],
      ['Industry / category', industry],
      ['Company description', description],
      ["Contact person's name", contactName],
      ['Business phone number', phone],
      ['Business address', address],
      ['Country', country],
      ['State', state],
    ];
    for (const [label, val] of requiredFields) {
      if (!val || String(val).trim().length < 2) {
        return res.status(400).json({
          success: false,
          error: `${label} is required.`,
        });
      }
    }

    let normalizedWebsite = '';
    if (website && String(website).trim()) {
      const checked = sanitizeHttpUrl(website);
      if (!checked) {
        return res.status(400).json({
          success: false,
          error: 'Please enter a valid company website URL (e.g., https://company.com).',
        });
      }
      normalizedWebsite = checked;
    }

    let supportingDocPath = '';
    let supportingDocName = '';
    if (supportingDocument?.dataUrl) {
      const uploaded = await uploadDataUrlToBucket({
        bucket: 'corporate-verification-docs',
        dataUrl: supportingDocument.dataUrl,
        fileName: supportingDocument.fileName || 'verification_doc',
        folder: authUid,
        allowedMimes: ALLOWED_DOC_MIME,
      });
      supportingDocPath = uploaded.path;
      supportingDocName = String(supportingDocument.fileName || 'Supporting Document').slice(0, 120);
    }

    let uploadedLogoUrl = '';
    if (companyLogo?.dataUrl) {
      const uploadedLogo = await uploadDataUrlToBucket({
        bucket: 'corporate-ad-media',
        dataUrl: companyLogo.dataUrl,
        fileName: companyLogo.fileName || 'company_logo',
        folder: `${authUid}/logo`,
        allowedMimes: ALLOWED_CREATIVE_MIME,
      });
      uploadedLogoUrl = uploadedLogo.url;
    }

    const cleanHighlightColor = sanitizeHexColor(brandHighlightColor) || '#2563EB';

    const { data: insertedCompany, error: insertErr } = await supabaseAdmin
      .from('corporate_accounts')
      .insert({
        auth_user_id: authUid,
        account_type: 'corporate_advertiser',
        company_name: String(companyName).trim(),
        brand_name: String(brandName).trim(),
        logo_url: uploadedLogoUrl,
        brand_highlight_color: cleanHighlightColor,
        industry: String(industry).trim(),
        registration_number: String(registrationNumber || '').trim(),
        website: normalizedWebsite,
        description: String(description).trim(),
        contact_name: String(contactName).trim(),
        official_email: cleanEmail,
        phone: String(phone).trim(),
        address: String(address).trim(),
        country: String(country).trim(),
        state: String(state).trim(),
        supporting_document_url: supportingDocPath,
        supporting_document_name: supportingDocName,
        status: 'Pending',
      })
      .select(CORPORATE_ACCOUNT_COLUMNS)
      .single();

    if (insertErr || !insertedCompany) {
      return res.status(500).json({
        success: false,
        error: insertErr?.message || 'Failed to complete corporate application.',
      });
    }

    await logCorporateAudit({
      actorUserId: insertedCompany.id,
      actorName: insertedCompany.company_name,
      actorRole: 'corporate_applicant',
      action: 'COMPANY_APPLICATION_COMPLETED_FROM_STUDENT_LOGIN',
      targetType: 'corporate_account',
      targetId: insertedCompany.id,
      details: {
        companyName: insertedCompany.company_name,
        brandName: insertedCompany.brand_name,
        industry: insertedCompany.industry,
        officialEmail: cleanEmail,
      },
    });

    await dispatchCorporateAdminNotification({
      title: 'New Corporate Advertiser Application',
      message: `${insertedCompany.brand_name || insertedCompany.company_name} (${insertedCompany.industry}) completed a Corporate Advertising application and awaits Admin review.`,
      actionUrl: '/admin?tab=corporate_ads',
    });

    return res.status(201).json({
      success: true,
      accessToken: token,
      company: mapCompanyRow(insertedCompany, { accountSource: 'grobaax_user' }),
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Failed to complete corporate application.',
    });
  }
});

corporateAdsRouter.post('/auth/forgot-password', async (req: Request, res: Response) => {
  try {
    const { email } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a valid email address.',
      });
    }

    const { data: company } = await supabaseAdmin
      .from('corporate_accounts')
      .select('id, official_email')
      .ilike('official_email', cleanEmail)
      .maybeSingle();

    if (company) {
      const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
      const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim() || 'https';
      const redirectTo = reqHost.includes('advertise.grobaax.com')
        ? `${proto}://${reqHost}/login?reset=1`
        : 'https://advertise.grobaax.com/login?reset=1';

      const anonClient = createStatelessSupabaseClient();
      const { error: resetErr } = await anonClient.auth.resetPasswordForEmail(
        company.official_email || cleanEmail,
        { redirectTo }
      );
      if (resetErr) {
        return res.status(400).json({
          success: false,
          error:
            resetErr.message ||
            'Unable to send password reset email right now. Please try again in a moment.',
        });
      }
    }

    return res.json({
      success: true,
      message:
        'If an advertiser account is registered with that email address, password reset instructions have been sent to your inbox.',
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Unable to process password reset request.',
    });
  }
});

corporateAdsRouter.post('/auth/reset-password', async (req: Request, res: Response) => {
  try {
    const token = extractBearerToken(req);
    const { newPassword } = req.body || {};

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Password reset link is missing or expired. Please request a new reset email.',
      });
    }
    if (!newPassword || String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        error: 'New password must be at least 8 characters long.',
      });
    }

    const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !authData?.user) {
      return res.status(401).json({
        success: false,
        error: 'Reset session has expired. Please request a fresh password reset email.',
      });
    }

    const { data: company } = await supabaseAdmin
      .from('corporate_accounts')
      .select(CORPORATE_ACCOUNT_COLUMNS)
      .eq('auth_user_id', authData.user.id)
      .maybeSingle();

    if (!company) {
      return res.status(403).json({
        success: false,
        error: 'No Corporate Advertiser account found for this reset link.',
      });
    }

    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(authData.user.id, {
      password: String(newPassword),
    });

    if (updateErr) {
      return res.status(400).json({
        success: false,
        error: updateErr.message || 'Could not update password.',
      });
    }

    const anonClient = createStatelessSupabaseClient();
    const { data: signInData } = await anonClient.auth.signInWithPassword({
      email: company.official_email,
      password: String(newPassword),
    });

    return res.json({
      success: true,
      accessToken: signInData?.session?.access_token || '',
      refreshToken: signInData?.session?.refresh_token || '',
      company: mapCompanyRow(company),
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Password reset failed.',
    });
  }
});

// ============================================================================
// 3. AUTHENTICATED COMPANY PROFILE, UPLOAD, BILLING & CAMPAIGNS
// ============================================================================

corporateAdsRouter.get('/me', requireCorporateAuth, async (req: Request, res: Response) => {
  try {
    const company = req.corporateCompany;
    await expireOverdueRecords(company.id);

    const { data: latestCompany } = await supabaseAdmin
      .from('corporate_accounts')
      .select(CORPORATE_ACCOUNT_COLUMNS)
      .eq('id', company.id)
      .single();

    const activeSub = await getActiveSubscriptionForCompany(company.id);

    const { data: latestSub } = await supabaseAdmin
      .from('corporate_subscriptions')
      .select(CORPORATE_SUBSCRIPTION_COLUMNS)
      .eq('company_id', company.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data: campaigns } = await supabaseAdmin
      .from('corporate_ad_campaigns')
      .select('id, status, impressions_count, clicks_count')
      .eq('company_id', company.id);

    const totalImpressions = (campaigns || []).reduce(
      (s, c: any) => s + Number(c.impressions_count || 0),
      0
    );
    const totalClicks = (campaigns || []).reduce(
      (s, c: any) => s + Number(c.clicks_count || 0),
      0
    );
    const activeCampaignsCount = (campaigns || []).filter(
      (c: any) => c.status === 'Active'
    ).length;
    const ctr =
      totalImpressions > 0
        ? Number(((totalClicks / totalImpressions) * 100).toFixed(2))
        : 0;

    return res.json({
      success: true,
      company: mapCompanyRow(latestCompany || company),
      activeSubscription: mapSubscriptionRow(activeSub),
      latestSubscription: mapSubscriptionRow(latestSub),
      analyticsSummary: {
        totalCampaigns: (campaigns || []).length,
        activeCampaignsCount,
        totalImpressions,
        totalClicks,
        ctr,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

corporateAdsRouter.put('/profile', requireCorporateAuth, async (req: Request, res: Response) => {
  try {
    const company = req.corporateCompany;
    const {
      brandName,
      website,
      description,
      contactName,
      phone,
      address,
      country,
      state,
      registrationNumber,
      brandHighlightColor,
      logoUrl,
    } = req.body || {};

    let cleanWebsite = company.website || '';
    if (website !== undefined) {
      if (String(website).trim() === '') {
        cleanWebsite = '';
      } else {
        const checked = sanitizeHttpUrl(website);
        if (!checked) {
          return res.status(400).json({ success: false, error: 'Invalid website URL.' });
        }
        cleanWebsite = checked;
      }
    }

    let cleanHighlightColor = sanitizeHexColor(company.brand_highlight_color) || '#2563EB';
    if (brandHighlightColor !== undefined) {
      if (String(brandHighlightColor).trim() === '') {
        cleanHighlightColor = '#2563EB';
      } else {
        const validHex = sanitizeHexColor(brandHighlightColor);
        if (!validHex) {
          return res.status(400).json({
            success: false,
            error: 'Brand highlight color must be a valid hex color (e.g. #2563EB).',
          });
        }
        cleanHighlightColor = validHex;
      }
    }

    let cleanLogoUrl = company.logo_url || '';
    if (logoUrl !== undefined) {
      if (String(logoUrl).trim() === '') {
        cleanLogoUrl = '';
      } else {
        const checkedLogo = sanitizeHttpUrl(logoUrl);
        if (!checkedLogo) {
          return res.status(400).json({ success: false, error: 'Invalid logo URL.' });
        }
        cleanLogoUrl = checkedLogo;
      }
    }

    const { data: updated, error } = await supabaseAdmin
      .from('corporate_accounts')
      .update({
        brand_name: brandName ? String(brandName).trim() : company.brand_name,
        website: cleanWebsite,
        description: description ? String(description).trim() : company.description,
        contact_name: contactName ? String(contactName).trim() : company.contact_name,
        phone: phone ? String(phone).trim() : company.phone,
        address: address ? String(address).trim() : company.address,
        country: country ? String(country).trim() : company.country,
        state: state ? String(state).trim() : company.state,
        registration_number:
          registrationNumber !== undefined
            ? String(registrationNumber).trim()
            : company.registration_number,
        brand_highlight_color: cleanHighlightColor,
        logo_url: cleanLogoUrl,
        updated_at: new Date().toISOString(),
      })
      .eq('id', company.id)
      .select(CORPORATE_ACCOUNT_COLUMNS)
      .single();

    if (error) {
      return res.status(500).json({ success: false, error: error.message });
    }

    return res.json({ success: true, company: mapCompanyRow(updated) });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

corporateAdsRouter.post(
  '/upload-media',
  requireCorporateAuth,
  async (req: Request, res: Response) => {
    try {
      const company = req.corporateCompany;
      const { kind = 'creative', dataUrl, fileName = 'upload' } = req.body || {};

      if (kind === 'verification_doc') {
        const uploaded = await uploadDataUrlToBucket({
          bucket: 'corporate-verification-docs',
          dataUrl,
          fileName,
          folder: company.id,
          allowedMimes: ALLOWED_DOC_MIME,
        });
        await supabaseAdmin
          .from('corporate_accounts')
          .update({
            supporting_document_url: uploaded.path,
            supporting_document_name: String(fileName).slice(0, 120),
            updated_at: new Date().toISOString(),
          })
          .eq('id', company.id);

        return res.json({
          success: true,
          path: uploaded.path,
          fileName: String(fileName).slice(0, 120),
        });
      }

      if (kind === 'logo') {
        const uploaded = await uploadDataUrlToBucket({
          bucket: 'corporate-ad-media',
          dataUrl,
          fileName,
          folder: `${company.id}/logo`,
          allowedMimes: ALLOWED_CREATIVE_MIME,
        });
        const { data: updatedCompany, error: updateErr } = await supabaseAdmin
          .from('corporate_accounts')
          .update({
            logo_url: uploaded.url,
            updated_at: new Date().toISOString(),
          })
          .eq('id', company.id)
          .select(CORPORATE_ACCOUNT_COLUMNS)
          .single();

        if (updateErr) {
          return res.status(500).json({ success: false, error: updateErr.message });
        }

        return res.json({
          success: true,
          imageUrl: uploaded.url,
          path: uploaded.path,
          company: mapCompanyRow(updatedCompany),
        });
      }

      const uploaded = await uploadDataUrlToBucket({
        bucket: 'corporate-ad-media',
        dataUrl,
        fileName,
        folder: company.id,
        allowedMimes: ALLOWED_CREATIVE_MIME,
      });

      return res.json({
        success: true,
        imageUrl: uploaded.url,
        path: uploaded.path,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || 'Media upload failed.',
      });
    }
  }
);

// ============================================================================
// 4. CORPORATE PAYSTACK PAYMENT & IDEMPOTENT SUBSCRIPTION ACTIVATION
// ============================================================================

async function verifyAndActivateCorporatePayment(params: {
  payment: any;
  gatewayTx: any;
}) {
  const { payment, gatewayTx } = params;

  // Enforce verified Paystack status & paid amount >= plan price
  const paidNaira = gatewayTx.amount ? Number(gatewayTx.amount) / 100 : 0;
  const expectedNaira = Number(payment.amount_naira || 0);
  const gatewayStatus = String(gatewayTx.status || '').toLowerCase();
  if (gatewayStatus !== 'success' || paidNaira < expectedNaira) {
    const createdAgeMs = payment.created_at
      ? Date.now() - new Date(payment.created_at).getTime()
      : 0;
    const isTerminalFailure =
      gatewayStatus === 'failed' ||
      gatewayStatus === 'reversed' ||
      (gatewayStatus === 'abandoned' && createdAgeMs > 15 * 60 * 1000);

    if (isTerminalFailure) {
      await supabaseAdmin
        .from('corporate_payments')
        .update({
          status: 'failed',
          gateway_response: String(gatewayTx.gateway_response || gatewayTx.status || 'Payment failed'),
          gateway_payload: gatewayTx,
          updated_at: new Date().toISOString(),
        })
        .eq('id', payment.id)
        .eq('status', 'pending');
    }

    // Treat all non-terminal statuses (ongoing, pending, open_url, processing, queued, send_otp, send_pin, pay_offline, pending_bank_transfer, recent abandoned) as pending
    return {
      verified: false,
      isPending: !isTerminalFailure,
      status: gatewayStatus || 'pending',
    };
  }

  // Idempotent guard: atomic transition from non-success -> success
  const nowIso = new Date().toISOString();
  const receiptNumber = `GRBX-CORP-${new Date().getFullYear()}${String(
    new Date().getMonth() + 1
  ).padStart(2, '0')}-${payment.reference.slice(-6)}`;

  const { data: claimedPayment } = await supabaseAdmin
    .from('corporate_payments')
    .update({
      status: 'success',
      channel: gatewayTx.channel || 'paystack',
      gateway_response: String(gatewayTx.gateway_response || 'Approved'),
      gateway_payload: gatewayTx,
      receipt_number: payment.receipt_number || receiptNumber,
      paid_at: gatewayTx.paid_at || nowIso,
      verified_at: nowIso,
      updated_at: nowIso,
    })
    .eq('id', payment.id)
    .neq('status', 'success')
    .select(CORPORATE_PAYMENT_COLUMNS)
    .maybeSingle();

  // If another concurrent call already activated this payment, return existing records cleanly
  if (!claimedPayment) {
    const { data: existingPay } = await supabaseAdmin
      .from('corporate_payments')
      .select(CORPORATE_PAYMENT_COLUMNS)
      .eq('id', payment.id)
      .single();
    const { data: existingSub } = await supabaseAdmin
      .from('corporate_subscriptions')
      .select(CORPORATE_SUBSCRIPTION_COLUMNS)
      .eq('payment_reference', payment.reference)
      .maybeSingle();
    return {
      verified: true,
      idempotent: true,
      payment: mapPaymentRow(existingPay || payment),
      subscription: mapSubscriptionRow(existingSub),
    };
  }

  // Handle optional Sponsor Ticker Upgrade vs Plan Subscription cleanly
  if (payment.purchase_type === 'ticker_upgrade') {
    let targetSubId = payment.subscription_id || null;
    if (!targetSubId) {
      const { data: activeSub } = await supabaseAdmin
        .from('corporate_subscriptions')
        .select('id')
        .eq('company_id', payment.company_id)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      targetSubId = activeSub?.id || null;
    }

    let updatedSub: any = null;
    if (targetSubId) {
      const { data: subRow } = await supabaseAdmin
        .from('corporate_subscriptions')
        .update({
          ticker_upgrade_active: true,
          ticker_upgrade_payment_id: claimedPayment.id,
          updated_at: nowIso,
        })
        .eq('id', targetSubId)
        .select(CORPORATE_SUBSCRIPTION_COLUMNS)
        .maybeSingle();
      updatedSub = subRow || null;

      await supabaseAdmin
        .from('corporate_payments')
        .update({ subscription_id: targetSubId, updated_at: nowIso })
        .eq('id', claimedPayment.id);
      claimedPayment.subscription_id = targetSubId;
    }

    return {
      verified: true,
      idempotent: false,
      payment: mapPaymentRow(claimedPayment),
      subscription: mapSubscriptionRow(updatedSub),
    };
  }

  // Load authoritative plan configuration from DB
  const { data: plan } = await supabaseAdmin
    .from('corporate_subscription_plans')
    .select(CORPORATE_PLAN_COLUMNS)
    .eq('id', payment.plan_id)
    .single();

  const durationDays = Number(plan?.duration_days || 30);
  const startDate = new Date();
  const expiryDate = new Date(startDate.getTime() + durationDays * 24 * 60 * 60 * 1000);

  // Supersede previous active subscription on upgrade/renewal
  await supabaseAdmin
    .from('corporate_subscriptions')
    .update({ status: 'superseded', updated_at: nowIso })
    .eq('company_id', payment.company_id)
    .eq('status', 'active');

  const { data: createdSub, error: subErr } = await supabaseAdmin
    .from('corporate_subscriptions')
    .insert({
      company_id: payment.company_id,
      plan_id: payment.plan_id,
      payment_id: claimedPayment.id,
      payment_reference: claimedPayment.reference,
      plan_name_snapshot: plan?.name || payment.plan_name_snapshot || 'Corporate Plan',
      monthly_price_snapshot: Number(plan?.monthly_price_naira || expectedNaira),
      duration_days_snapshot: durationDays,
      max_active_campaigns_snapshot: Number(plan?.max_active_campaigns || 1),
      campaign_duration_days_snapshot: Number(plan?.campaign_duration_days || durationDays),
      placement_eligibility_snapshot: plan?.placement_eligibility || ['school_blog_article_footer'],
      sponsor_ticker_mode_snapshot: plan?.sponsor_ticker_mode || 'none',
      max_ticker_campaigns_snapshot: Number(plan?.max_ticker_campaigns || 0),
      ticker_campaign_duration_days_snapshot: Number(plan?.ticker_campaign_duration_days || durationDays),
      ticker_upgrade_price_snapshot: Number(plan?.ticker_upgrade_price_naira || 0),
      ticker_upgrade_active: false,
      status: 'active',
      start_date: startDate.toISOString(),
      expiry_date: expiryDate.toISOString(),
    })
    .select(CORPORATE_SUBSCRIPTION_COLUMNS)
    .single();

  if (subErr) {
    console.error('[CorporateAds] Subscription insert error:', subErr);
  } else if (createdSub) {
    await supabaseAdmin
      .from('corporate_payments')
      .update({ subscription_id: createdSub.id, updated_at: nowIso })
      .eq('id', claimedPayment.id);
    claimedPayment.subscription_id = createdSub.id;
  }

  return {
    verified: true,
    idempotent: false,
    payment: mapPaymentRow(claimedPayment),
    subscription: mapSubscriptionRow(createdSub),
  };
}

corporateAdsRouter.post(
  '/payments/initialize',
  requireCorporateAuth,
  async (req: Request, res: Response) => {
    try {
      const company = req.corporateCompany;
      if (company.status !== 'Approved') {
        return res.status(403).json({
          success: false,
          error:
            'Only Approved companies can subscribe to Corporate Advertising plans. Your current status is ' +
            company.status +
            '.',
        });
      }

      const {
        planId,
        callbackUrl,
        purchaseType = 'plan_subscription',
      } = req.body || {};
      const isTickerUpgrade = purchaseType === 'ticker_upgrade';

      let targetPlanId = planId;
      let activeSub: any = null;
      if (isTickerUpgrade) {
        activeSub = await getActiveSubscriptionForCompany(company.id);
        if (!activeSub) {
          return res.status(400).json({
            success: false,
            error:
              'An active Corporate Advertising plan subscription is required before purchasing a Sponsor Ticker upgrade.',
          });
        }
        if (activeSub.sponsor_ticker_mode_snapshot !== 'optional_upgrade') {
          return res.status(400).json({
            success: false,
            error: 'Your active plan does not use an optional Sponsor Ticker upgrade.',
          });
        }
        if (activeSub.ticker_upgrade_active) {
          return res.status(400).json({
            success: false,
            error: 'Sponsor Ticker upgrade is already active on your current subscription.',
          });
        }
        targetPlanId = activeSub.plan_id;
      }

      if (!targetPlanId) {
        return res.status(400).json({ success: false, error: 'Subscription plan ID is required.' });
      }

      const { data: plan } = await supabaseAdmin
        .from('corporate_subscription_plans')
        .select(CORPORATE_PLAN_COLUMNS)
        .eq('id', targetPlanId)
        .maybeSingle();

      if (!plan || (!isTickerUpgrade && !plan.is_active)) {
        return res.status(404).json({
          success: false,
          error: 'Selected corporate subscription plan is unavailable or inactive.',
        });
      }

      const secretKey = getSecretKey();
      const publicKey = getPublicKey();
      if (!secretKey || (!secretKey.startsWith('sk_live_') && !secretKey.startsWith('sk_test_'))) {
        return res.status(503).json({
          success: false,
          code: 'PAYSTACK_NOT_CONFIGURED',
          error:
            'Paystack secret key (PAYSTACK_SECRET_KEY) is not configured on the server. Payment cannot be initialized.',
        });
      }

      const amountNaira = isTickerUpgrade
        ? Number(activeSub?.ticker_upgrade_price_snapshot || plan.ticker_upgrade_price_naira || 0)
        : Number(plan.monthly_price_naira);

      if (Number.isNaN(amountNaira) || amountNaira <= 0) {
        return res.status(400).json({
          success: false,
          error: isTickerUpgrade
            ? 'No Sponsor Ticker upgrade price has been configured for your plan.'
            : 'Invalid plan price.',
        });
      }

      const amountKobo = Math.round(amountNaira * 100);
      const reference = `GRBX_CORP_${Date.now()}_${crypto
        .randomBytes(3)
        .toString('hex')
        .toUpperCase()}`;

      const planLabel = isTickerUpgrade
        ? `${activeSub?.plan_name_snapshot || plan.name} — Sponsor Ticker Upgrade`
        : plan.name;

      // Record pending payment before calling gateway
      const { data: pendingPay, error: payInsertErr } = await supabaseAdmin
        .from('corporate_payments')
        .insert({
          company_id: company.id,
          subscription_id: isTickerUpgrade ? activeSub.id : null,
          plan_id: plan.id,
          plan_name_snapshot: planLabel,
          purchase_type: isTickerUpgrade ? 'ticker_upgrade' : 'plan_subscription',
          reference,
          amount_naira: amountNaira,
          currency: plan.currency || 'NGN',
          status: 'pending',
          channel: 'paystack',
        })
        .select('id, reference, amount_naira')
        .single();

      if (payInsertErr || !pendingPay) {
        return res.status(500).json({
          success: false,
          error: payInsertErr?.message || 'Could not create payment record.',
        });
      }

      let resolvedCallback = callbackUrl;
      if (!resolvedCallback) {
        const origin =
          (req.headers.origin as string) || 'https://advertise.grobaax.com';
        resolvedCallback = `${origin.replace(/\/+$/, '')}/dashboard?tab=billing&reference=${encodeURIComponent(
          reference
        )}`;
      }

      const psRes = await safePaystackFetch(
        `${getPaystackBaseUrl()}/transaction/initialize`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${secretKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: company.official_email,
            amount: amountKobo,
            reference,
            currency: plan.currency || 'NGN',
            callback_url: resolvedCallback,
            channels: ['card', 'bank', 'bank_transfer', 'ussd', 'qr', 'mobile_money'],
            metadata: {
              channel_type: 'corporate_advertising',
              purchaseType: isTickerUpgrade ? 'ticker_upgrade' : 'plan_subscription',
              companyId: company.id,
              companyName: company.company_name,
              planId: plan.id,
              planName: planLabel,
              amountNaira,
            },
          }),
        }
      );

      if (!psRes.isJson || !psRes.data?.status || !psRes.data?.data) {
        await supabaseAdmin
          .from('corporate_payments')
          .update({
            status: 'failed',
            gateway_response: psRes.data?.message || `Gateway HTTP ${psRes.status}`,
            updated_at: new Date().toISOString(),
          })
          .eq('id', pendingPay.id);

        return res.status(502).json({
          success: false,
          error:
            psRes.data?.message ||
            'Failed to initialize transaction with Paystack gateway.',
        });
      }

      return res.json({
        success: true,
        reference,
        authorizationUrl: psRes.data.data.authorization_url,
        accessCode: psRes.data.data.access_code,
        publicKey,
        amountNaira,
        currency: plan.currency || 'NGN',
        plan: mapPlanRow(plan),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.post(
  '/payments/verify',
  requireCorporateAuth,
  async (req: Request, res: Response) => {
    try {
      const company = req.corporateCompany;
      const reference = String(req.body?.reference || req.query?.reference || '').trim();
      if (!reference) {
        return res.status(400).json({ success: false, error: 'Payment reference is required.' });
      }

      const { data: payment } = await supabaseAdmin
        .from('corporate_payments')
        .select(CORPORATE_PAYMENT_COLUMNS)
        .eq('reference', reference)
        .eq('company_id', company.id)
        .maybeSingle();

      if (!payment) {
        return res.status(404).json({
          success: false,
          error: 'Corporate payment reference not found for your company.',
        });
      }

      // Already verified previously -> idempotent return
      if (payment.status === 'success') {
        const { data: sub } = await supabaseAdmin
          .from('corporate_subscriptions')
          .select(CORPORATE_SUBSCRIPTION_COLUMNS)
          .eq('payment_reference', payment.reference)
          .maybeSingle();
        return res.json({
          success: true,
          verified: true,
          idempotent: true,
          payment: mapPaymentRow(payment),
          subscription: mapSubscriptionRow(sub),
        });
      }

      const secretKey = getSecretKey();
      if (!secretKey) {
        return res.status(503).json({
          success: false,
          verified: false,
          error: 'Paystack secret key is not configured.',
        });
      }

      const psVerify = await safePaystackFetch(
        `${getPaystackBaseUrl()}/transaction/verify/${encodeURIComponent(reference)}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${secretKey}` },
        }
      );

      if (!psVerify.isJson || !psVerify.data?.status || !psVerify.data?.data) {
        const psMsg = String(psVerify.data?.message || '').toLowerCase();
        const looksInProgress =
          psVerify.status >= 500 ||
          psVerify.status === 0 ||
          psMsg.includes('not found') ||
          psMsg.includes('pending') ||
          psMsg.includes('try again');
        return res.json({
          success: looksInProgress,
          verified: false,
          isPending: looksInProgress,
          status: looksInProgress ? 'pending' : 'failed',
          error: psVerify.data?.message || 'Unable to verify payment with Paystack.',
        });
      }

      const result = await verifyAndActivateCorporatePayment({
        payment,
        gatewayTx: psVerify.data.data,
      });

      return res.json({
        success: true,
        ...result,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

async function reconcilePendingPaymentsForCompany(companyId: string) {
  const secretKey = getSecretKey();
  if (!secretKey || (!secretKey.startsWith('sk_live_') && !secretKey.startsWith('sk_test_'))) {
    return { verifiedPayments: [] as any[], latestSubscription: null as any };
  }

  const cutoffIso = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
  const { data: pendingRows } = await supabaseAdmin
    .from('corporate_payments')
    .select(CORPORATE_PAYMENT_COLUMNS)
    .eq('company_id', companyId)
    .eq('status', 'pending')
    .gte('created_at', cutoffIso)
    .order('created_at', { ascending: false })
    .limit(5);

  const verifiedPayments: any[] = [];
  let latestSubscription: any = null;

  if (!pendingRows || pendingRows.length === 0) {
    return { verifiedPayments, latestSubscription };
  }

  await Promise.all(
    pendingRows.map(async (payRow: any) => {
      try {
        const psVerify = await safePaystackFetch(
          `${getPaystackBaseUrl()}/transaction/verify/${encodeURIComponent(payRow.reference)}`,
          {
            method: 'GET',
            headers: { Authorization: `Bearer ${secretKey}` },
          }
        );
        if (psVerify.isJson && psVerify.data?.status && psVerify.data?.data) {
          const result: any = await verifyAndActivateCorporatePayment({
            payment: payRow,
            gatewayTx: psVerify.data.data,
          });
          if (result?.verified && result.payment) {
            verifiedPayments.push(result.payment);
            if (result.subscription) {
              latestSubscription = result.subscription;
            }
          }
        }
      } catch (err) {
        console.warn('[CorporateAds] Pending payment reconcile notice:', err);
      }
    })
  );

  return { verifiedPayments, latestSubscription };
}

corporateAdsRouter.post(
  '/payments/reconcile-pending',
  requireCorporateAuth,
  async (req: Request, res: Response) => {
    try {
      const company = req.corporateCompany;
      const { verifiedPayments, latestSubscription } =
        await reconcilePendingPaymentsForCompany(company.id);

      await expireOverdueRecords(company.id);

      const [activeSub, subsRes, payRes] = await Promise.all([
        getActiveSubscriptionForCompany(company.id),
        supabaseAdmin
          .from('corporate_subscriptions')
          .select(CORPORATE_SUBSCRIPTION_COLUMNS)
          .eq('company_id', company.id)
          .order('created_at', { ascending: false })
          .limit(30),
        supabaseAdmin
          .from('corporate_payments')
          .select(CORPORATE_PAYMENT_COLUMNS)
          .eq('company_id', company.id)
          .order('created_at', { ascending: false })
          .limit(50),
      ]);

      return res.json({
        success: true,
        reconciledCount: verifiedPayments.length,
        verifiedPayments,
        latestVerifiedPayment: verifiedPayments[0] || null,
        activeSubscription: mapSubscriptionRow(activeSub) || latestSubscription,
        subscriptions: (subsRes.data || []).map(mapSubscriptionRow),
        payments: (payRes.data || []).map(mapPaymentRow),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

export async function handleCorporatePaystackWebhookEvent(event: {
  event?: string;
  data?: any;
}): Promise<boolean> {
  try {
    const reference = String(event?.data?.reference || '');
    const isCorporateChannel =
      reference.startsWith('GRBX_CORP_') ||
      event?.data?.metadata?.channel_type === 'corporate_advertising';
    if (!isCorporateChannel || !reference) return false;

    const { data: payment } = await supabaseAdmin
      .from('corporate_payments')
      .select(CORPORATE_PAYMENT_COLUMNS)
      .eq('reference', reference)
      .maybeSingle();

    if (!payment) return true;

    if (event.event === 'charge.success') {
      await verifyAndActivateCorporatePayment({
        payment,
        gatewayTx: event.data,
      });
    } else if (event.event === 'charge.failed' && payment.status === 'pending') {
      await supabaseAdmin
        .from('corporate_payments')
        .update({
          status: 'failed',
          gateway_response: String(event.data?.gateway_response || 'Payment failed'),
          gateway_payload: event.data,
          updated_at: new Date().toISOString(),
        })
        .eq('id', payment.id)
        .eq('status', 'pending');
    }
    return true;
  } catch (err) {
    console.warn('[CorporateAds] Webhook processing notice:', err);
    return false;
  }
}

corporateAdsRouter.post('/payments/webhook', async (req: Request, res: Response) => {
  try {
    const secretKey = getSecretKey();
    const signature = req.headers['x-paystack-signature'];

    let event: any = null;
    if (typeof req.body === 'object' && req.body !== null && !Buffer.isBuffer(req.body)) {
      event = req.body;
    } else {
      const bodyStr = Buffer.isBuffer(req.body)
        ? req.body.toString('utf8')
        : String(req.body || '');
      if (secretKey && signature) {
        const hash = crypto.createHmac('sha512', secretKey).update(bodyStr).digest('hex');
        if (hash !== signature) {
          return res.status(400).send('Invalid signature');
        }
      }
      event = JSON.parse(bodyStr);
    }

    await handleCorporatePaystackWebhookEvent(event);

    return res.status(200).json({ received: true });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

corporateAdsRouter.get('/billing', requireCorporateAuth, async (req: Request, res: Response) => {
  try {
    const company = req.corporateCompany;
    // Automatically reconcile any recent pending Paystack transactions (e.g. OPay, Zap, Bank, Card 3DS)
    await reconcilePendingPaymentsForCompany(company.id);
    await expireOverdueRecords(company.id);

    const [activeSub, subsRes, payRes] = await Promise.all([
      getActiveSubscriptionForCompany(company.id),
      supabaseAdmin
        .from('corporate_subscriptions')
        .select(CORPORATE_SUBSCRIPTION_COLUMNS)
        .eq('company_id', company.id)
        .order('created_at', { ascending: false })
        .limit(30),
      supabaseAdmin
        .from('corporate_payments')
        .select(CORPORATE_PAYMENT_COLUMNS)
        .eq('company_id', company.id)
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

    return res.json({
      success: true,
      activeSubscription: mapSubscriptionRow(activeSub),
      subscriptions: (subsRes.data || []).map(mapSubscriptionRow),
      payments: (payRes.data || []).map(mapPaymentRow),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================================
// 5. COMPANY CAMPAIGN MANAGEMENT
// ============================================================================

corporateAdsRouter.get('/campaigns', requireCorporateAuth, async (req: Request, res: Response) => {
  try {
    const company = req.corporateCompany;
    await expireOverdueRecords(company.id);

    const { data, error } = await supabaseAdmin
      .from('corporate_ad_campaigns')
      .select(CORPORATE_CAMPAIGN_COLUMNS)
      .eq('company_id', company.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      return res.status(500).json({ success: false, error: error.message });
    }

    return res.json({
      success: true,
      campaigns: (data || []).map((row) => mapCampaignRow(row, company)),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

corporateAdsRouter.post('/campaigns', requireCorporateAuth, async (req: Request, res: Response) => {
  try {
    const company = req.corporateCompany;
    if (company.status !== 'Approved') {
      return res.status(403).json({
        success: false,
        error: 'Only Approved companies can create advertising campaigns.',
      });
    }

    const activeSub = await getActiveSubscriptionForCompany(company.id);
    if (!activeSub) {
      return res.status(403).json({
        success: false,
        error:
          'An active corporate advertising subscription is required before creating or submitting campaigns.',
      });
    }

    const {
      campaignName,
      headline,
      adText,
      creativeImageUrl,
      destinationUrl,
      ctaLabel = 'Learn More',
      placementType = 'school_blog_article_footer',
      requestedDurationDays,
      submitForReview = true,
      brandHighlightColor,
      applyColorToBrand = false,
    } = req.body || {};

    if (!campaignName || String(campaignName).trim().length < 2) {
      return res.status(400).json({ success: false, error: 'Campaign name is required.' });
    }
    if (!headline || String(headline).trim().length < 4) {
      return res.status(400).json({ success: false, error: 'Advertisement headline is required.' });
    }
    if (!adText || String(adText).trim().length < 10) {
      return res.status(400).json({ success: false, error: 'Advertisement description text is required.' });
    }
    if (!creativeImageUrl || String(creativeImageUrl).trim().length < 5) {
      return res.status(400).json({ success: false, error: 'Advertisement creative image is required.' });
    }

    const cleanDestUrl = sanitizeHttpUrl(destinationUrl);
    if (!cleanDestUrl) {
      return res.status(400).json({
        success: false,
        error: 'A valid destination website URL (https://...) is required.',
      });
    }

    const validHighlightColor =
      brandHighlightColor !== undefined && String(brandHighlightColor).trim() !== ''
        ? sanitizeHexColor(brandHighlightColor)
        : null;
    if (
      brandHighlightColor !== undefined &&
      String(brandHighlightColor).trim() !== '' &&
      !validHighlightColor
    ) {
      return res.status(400).json({
        success: false,
        error: 'Brand highlight color must be a valid hex color (e.g. #2563EB).',
      });
    }

    const allowedPlacements: string[] = Array.isArray(activeSub.placement_eligibility_snapshot)
      ? activeSub.placement_eligibility_snapshot
      : ['school_blog_article_footer'];
    const targetPlacement = String(placementType || 'school_blog_article_footer');
    if (!allowedPlacements.includes(targetPlacement) && !allowedPlacements.includes('all')) {
      return res.status(403).json({
        success: false,
        error: 'Your current subscription plan does not permit the selected placement option.',
      });
    }

    const maxDuration = Number(activeSub.campaign_duration_days_snapshot || 30);
    const parsedDuration = Math.min(
      Math.max(1, Number(requestedDurationDays) || maxDuration),
      maxDuration
    );

    if (submitForReview) {
      const { count } = await supabaseAdmin
        .from('corporate_ad_campaigns')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', company.id)
        .in('status', ['Pending Review', 'Approved', 'Active']);

      if ((count || 0) >= Number(activeSub.max_active_campaigns_snapshot || 1)) {
        return res.status(403).json({
          success: false,
          error: `Your current plan allows a maximum of ${activeSub.max_active_campaigns_snapshot} active or pending campaign(s). Pause an active campaign or upgrade your plan.`,
        });
      }
    }

    let nextCompany = company;
    if (applyColorToBrand && validHighlightColor) {
      const { data: updatedCo } = await supabaseAdmin
        .from('corporate_accounts')
        .update({
          brand_highlight_color: validHighlightColor,
          updated_at: new Date().toISOString(),
        })
        .eq('id', company.id)
        .select(CORPORATE_ACCOUNT_COLUMNS)
        .single();
      if (updatedCo) nextCompany = updatedCo;
    }

    // Company NEVER sets 'Active' or 'Approved' directly; only 'Draft' or 'Pending Review'
    const initialStatus = submitForReview ? 'Pending Review' : 'Draft';

    const { data: created, error } = await supabaseAdmin
      .from('corporate_ad_campaigns')
      .insert({
        company_id: company.id,
        subscription_id: activeSub.id,
        campaign_name: String(campaignName).trim(),
        headline: String(headline).trim(),
        ad_text: String(adText).trim(),
        creative_image_url: String(creativeImageUrl).trim(),
        destination_url: cleanDestUrl,
        cta_label: String(ctaLabel || 'Learn More').trim().slice(0, 40),
        placement_type: targetPlacement,
        requested_duration_days: parsedDuration,
        brand_highlight_color: validHighlightColor || '',
        status: initialStatus,
      })
      .select(CORPORATE_CAMPAIGN_COLUMNS)
      .single();

    if (error || !created) {
      return res.status(500).json({
        success: false,
        error: error?.message || 'Failed to save campaign.',
      });
    }

    if (initialStatus === 'Pending Review') {
      await dispatchCorporateAdminNotification({
        title: 'Corporate Blog Ad Pending Review',
        message: `${nextCompany.brand_name || nextCompany.company_name} submitted "${created.campaign_name}" for Admin moderation.`,
        actionUrl: '/admin?tab=corporate_ads',
      });
    }

    return res.status(201).json({
      success: true,
      campaign: mapCampaignRow(created, nextCompany),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

corporateAdsRouter.patch(
  '/campaigns/:id',
  requireCorporateAuth,
  async (req: Request, res: Response) => {
    try {
      const company = req.corporateCompany;
      const { id } = req.params;
      if (!UUID_RE.test(id || '')) {
        return res.status(400).json({ success: false, error: 'Invalid campaign ID.' });
      }

      const { data: camp } = await supabaseAdmin
        .from('corporate_ad_campaigns')
        .select(CORPORATE_CAMPAIGN_COLUMNS)
        .eq('id', id)
        .eq('company_id', company.id)
        .maybeSingle();

      if (!camp) {
        return res.status(404).json({ success: false, error: 'Campaign not found.' });
      }

      const { action } = req.body || {};
      const nowIso = new Date().toISOString();

      if (action === 'pause') {
        if (camp.status !== 'Active') {
          return res.status(400).json({ success: false, error: 'Only Active campaigns can be paused.' });
        }
        const { data: updated } = await supabaseAdmin
          .from('corporate_ad_campaigns')
          .update({ status: 'Paused', updated_at: nowIso })
          .eq('id', camp.id)
          .select(CORPORATE_CAMPAIGN_COLUMNS)
          .single();
        return res.json({ success: true, campaign: mapCampaignRow(updated, company) });
      }

      if (action === 'resume') {
        if (camp.status !== 'Paused' || !camp.reviewed_at) {
          return res.status(400).json({
            success: false,
            error: 'Only previously Admin-approved Paused campaigns can be resumed.',
          });
        }
        if (company.status !== 'Approved') {
          return res.status(403).json({
            success: false,
            error: 'Company must be Approved to resume campaigns.',
          });
        }
        const activeSub = await getActiveSubscriptionForCompany(company.id);
        if (!activeSub) {
          return res.status(403).json({
            success: false,
            error: 'An active corporate subscription is required to resume campaigns.',
          });
        }
        if (camp.expiry_date && new Date(camp.expiry_date).getTime() <= Date.now()) {
          return res.status(400).json({
            success: false,
            error: 'Campaign duration has expired. Please renew or create a new campaign.',
          });
        }
        const { count } = await supabaseAdmin
          .from('corporate_ad_campaigns')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', company.id)
          .eq('status', 'Active');
        if ((count || 0) >= Number(activeSub.max_active_campaigns_snapshot || 1)) {
          return res.status(403).json({
            success: false,
            error: `Active campaign limit (${activeSub.max_active_campaigns_snapshot}) reached on your plan.`,
          });
        }

        const { data: updated } = await supabaseAdmin
          .from('corporate_ad_campaigns')
          .update({
            status: 'Active',
            subscription_id: activeSub.id,
            updated_at: nowIso,
          })
          .eq('id', camp.id)
          .select(CORPORATE_CAMPAIGN_COLUMNS)
          .single();
        return res.json({ success: true, campaign: mapCampaignRow(updated, company) });
      }

      // Edit content / submit for Admin review
      if (!['Draft', 'Rejected', 'Paused', 'Pending Review'].includes(camp.status)) {
        return res.status(400).json({
          success: false,
          error: 'Pause the campaign before editing, or submit a new campaign.',
        });
      }

      const {
        campaignName,
        headline,
        adText,
        creativeImageUrl,
        destinationUrl,
        ctaLabel,
        requestedDurationDays,
        submitForReview,
        brandHighlightColor,
        applyColorToBrand = false,
      } = req.body || {};

      let cleanDestUrl = camp.destination_url;
      if (destinationUrl !== undefined) {
        const checked = sanitizeHttpUrl(destinationUrl);
        if (!checked) {
          return res.status(400).json({ success: false, error: 'Invalid destination URL.' });
        }
        cleanDestUrl = checked;
      }

      let nextCampaignColor = camp.brand_highlight_color || '';
      if (brandHighlightColor !== undefined) {
        if (String(brandHighlightColor).trim() === '') {
          nextCampaignColor = '';
        } else {
          const validHex = sanitizeHexColor(brandHighlightColor);
          if (!validHex) {
            return res.status(400).json({
              success: false,
              error: 'Brand highlight color must be a valid hex color (e.g. #2563EB).',
            });
          }
          nextCampaignColor = validHex;
        }
      }

      const activeSub = await getActiveSubscriptionForCompany(company.id);
      if (submitForReview) {
        if (company.status !== 'Approved' || !activeSub) {
          return res.status(403).json({
            success: false,
            error: 'Approved company and active subscription required to submit for review.',
          });
        }
        const { count } = await supabaseAdmin
          .from('corporate_ad_campaigns')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', company.id)
          .neq('id', camp.id)
          .in('status', ['Pending Review', 'Approved', 'Active']);
        if ((count || 0) >= Number(activeSub.max_active_campaigns_snapshot || 1)) {
          return res.status(403).json({
            success: false,
            error: `Plan limit of ${activeSub.max_active_campaigns_snapshot} active/pending campaigns reached.`,
          });
        }
      }

      let nextCompany = company;
      if (applyColorToBrand && nextCampaignColor) {
        const { data: updatedCo } = await supabaseAdmin
          .from('corporate_accounts')
          .update({
            brand_highlight_color: nextCampaignColor,
            updated_at: nowIso,
          })
          .eq('id', company.id)
          .select(CORPORATE_ACCOUNT_COLUMNS)
          .single();
        if (updatedCo) nextCompany = updatedCo;
      }

      const maxDuration = Number(activeSub?.campaign_duration_days_snapshot || camp.requested_duration_days || 30);
      const nextDuration =
        requestedDurationDays !== undefined
          ? Math.min(Math.max(1, Number(requestedDurationDays)), maxDuration)
          : camp.requested_duration_days;

      const nextStatus = submitForReview ? 'Pending Review' : 'Draft';

      const { data: updated, error } = await supabaseAdmin
        .from('corporate_ad_campaigns')
        .update({
          campaign_name: campaignName ? String(campaignName).trim() : camp.campaign_name,
          headline: headline ? String(headline).trim() : camp.headline,
          ad_text: adText ? String(adText).trim() : camp.ad_text,
          creative_image_url: creativeImageUrl
            ? String(creativeImageUrl).trim()
            : camp.creative_image_url,
          destination_url: cleanDestUrl,
          cta_label: ctaLabel ? String(ctaLabel).trim().slice(0, 40) : camp.cta_label,
          requested_duration_days: nextDuration,
          brand_highlight_color: nextCampaignColor,
          status: nextStatus,
          subscription_id: activeSub?.id || camp.subscription_id,
          rejection_reason: '',
          updated_at: nowIso,
        })
        .eq('id', camp.id)
        .select(CORPORATE_CAMPAIGN_COLUMNS)
        .single();

      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }

      if (nextStatus === 'Pending Review') {
        await dispatchCorporateAdminNotification({
          title: 'Corporate Blog Ad Submitted for Review',
          message: `${nextCompany.brand_name || nextCompany.company_name} submitted "${updated.campaign_name}" for Admin moderation.`,
          actionUrl: '/admin?tab=corporate_ads',
        });
      }

      return res.json({ success: true, campaign: mapCampaignRow(updated, nextCompany) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.delete(
  '/campaigns/:id',
  requireCorporateAuth,
  async (req: Request, res: Response) => {
    try {
      const company = req.corporateCompany;
      const { id } = req.params;
      if (!UUID_RE.test(id || '')) {
        return res.status(400).json({ success: false, error: 'Invalid campaign ID.' });
      }
      const { data: camp } = await supabaseAdmin
        .from('corporate_ad_campaigns')
        .select('id, status')
        .eq('id', id)
        .eq('company_id', company.id)
        .maybeSingle();

      if (!camp) {
        return res.status(404).json({ success: false, error: 'Campaign not found.' });
      }
      if (!['Draft', 'Rejected'].includes(camp.status)) {
        return res.status(400).json({
          success: false,
          error: 'Only Draft or Rejected campaigns can be deleted.',
        });
      }

      await supabaseAdmin.from('corporate_ad_campaigns').delete().eq('id', id);
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

// ============================================================================
// 5B. COMPANY SPONSOR TICKER CAMPAIGNS (STRICTLY TEXT-ONLY, SEPARATE FROM BLOG ADS)
// ============================================================================

corporateAdsRouter.get(
  '/ticker-campaigns',
  requireCorporateAuth,
  async (req: Request, res: Response) => {
    try {
      const company = req.corporateCompany;
      await expireOverdueRecords(company.id);

      const { data, error } = await supabaseAdmin
        .from('corporate_ticker_campaigns')
        .select(CORPORATE_TICKER_COLUMNS)
        .eq('company_id', company.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }

      return res.json({
        success: true,
        tickerCampaigns: (data || []).map((row) => mapTickerCampaignRow(row, company)),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.post(
  '/ticker-campaigns',
  requireCorporateAuth,
  async (req: Request, res: Response) => {
    try {
      const company = req.corporateCompany;
      if (company.status !== 'Approved') {
        return res.status(403).json({
          success: false,
          error: 'Only Approved companies can create Sponsor Ticker campaigns.',
        });
      }

      const activeSub = await getActiveSubscriptionForCompany(company.id);
      if (!activeSub) {
        return res.status(403).json({
          success: false,
          error: 'An active Corporate Advertising subscription is required.',
        });
      }

      if (!isSubscriptionTickerEligible(activeSub)) {
        const mode = activeSub.sponsor_ticker_mode_snapshot || 'none';
        return res.status(403).json({
          success: false,
          error:
            mode === 'optional_upgrade' && !activeSub.ticker_upgrade_active
              ? 'Please purchase the optional Sponsor Ticker add-on upgrade under Plans & Billing to unlock Sponsor Ticker campaigns.'
              : 'Your current corporate subscription plan does not include Sponsor Ticker placements.',
        });
      }

      const {
        campaignName,
        shortMessage,
        headline,
        fullDescription,
        destinationUrl,
        ctaLabel = 'Learn More',
        requestedDurationDays,
        submitForReview = true,
        brandHighlightColor,
        applyColorToBrand = false,
      } = req.body || {};

      if (!campaignName || String(campaignName).trim().length < 2) {
        return res.status(400).json({ success: false, error: 'Ticker campaign name is required.' });
      }
      const cleanShort = String(shortMessage || '').trim();
      if (cleanShort.length < 5 || cleanShort.length > 140) {
        return res.status(400).json({
          success: false,
          error: 'Short ticker message must be between 5 and 140 characters.',
        });
      }
      const cleanHeadline = String(headline || '').trim();
      if (cleanHeadline.length < 4 || cleanHeadline.length > 100) {
        return res.status(400).json({
          success: false,
          error: 'Promotional headline must be between 4 and 100 characters.',
        });
      }
      const cleanDesc = String(fullDescription || '').trim();
      if (cleanDesc.length < 10 || cleanDesc.length > 600) {
        return res.status(400).json({
          success: false,
          error: 'Full promotional description must be between 10 and 600 characters.',
        });
      }

      const cleanDestUrl = sanitizeHttpUrl(destinationUrl);
      if (!cleanDestUrl) {
        return res.status(400).json({
          success: false,
          error: 'A valid destination website URL (https://...) is required.',
        });
      }

      const validHighlightColor =
        brandHighlightColor !== undefined && String(brandHighlightColor).trim() !== ''
          ? sanitizeHexColor(brandHighlightColor)
          : null;
      if (
        brandHighlightColor !== undefined &&
        String(brandHighlightColor).trim() !== '' &&
        !validHighlightColor
      ) {
        return res.status(400).json({
          success: false,
          error: 'Brand highlight color must be a valid hex color (e.g. #2563EB).',
        });
      }

      const maxTickerQuota = Number(activeSub.max_ticker_campaigns_snapshot || 1);
      if (submitForReview) {
        const { count } = await supabaseAdmin
          .from('corporate_ticker_campaigns')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', company.id)
          .in('status', ['Pending Review', 'Approved', 'Active']);

        if ((count || 0) >= maxTickerQuota) {
          return res.status(403).json({
            success: false,
            error: `Your plan allows up to ${maxTickerQuota} active or pending Sponsor Ticker campaign(s). Pause an existing ticker campaign or upgrade your plan.`,
          });
        }
      }

      let nextCompany = company;
      if (applyColorToBrand && validHighlightColor) {
        const { data: updatedCo } = await supabaseAdmin
          .from('corporate_accounts')
          .update({
            brand_highlight_color: validHighlightColor,
            updated_at: new Date().toISOString(),
          })
          .eq('id', company.id)
          .select(CORPORATE_ACCOUNT_COLUMNS)
          .single();
        if (updatedCo) nextCompany = updatedCo;
      }

      const maxDuration = Number(activeSub.ticker_campaign_duration_days_snapshot || 30);
      const parsedDuration = Math.min(
        Math.max(1, Number(requestedDurationDays) || maxDuration),
        maxDuration
      );

      // Companies NEVER self-approve; always Draft or Pending Review
      const initialStatus = submitForReview ? 'Pending Review' : 'Draft';

      const { data: created, error } = await supabaseAdmin
        .from('corporate_ticker_campaigns')
        .insert({
          company_id: company.id,
          subscription_id: activeSub.id,
          campaign_name: String(campaignName).trim(),
          ticker_message: cleanShort,
          headline: cleanHeadline,
          full_description: cleanDesc,
          cta_label: String(ctaLabel || 'Learn More').trim().slice(0, 40),
          destination_url: cleanDestUrl,
          requested_duration_days: parsedDuration,
          brand_highlight_color: validHighlightColor || '',
          status: initialStatus,
        })
        .select(CORPORATE_TICKER_COLUMNS)
        .single();

      if (error || !created) {
        return res.status(500).json({
          success: false,
          error: error?.message || 'Failed to save Sponsor Ticker campaign.',
        });
      }

      if (initialStatus === 'Pending Review') {
        await dispatchCorporateAdminNotification({
          title: 'Sponsor Ticker Ad Pending Review',
          message: `${nextCompany.brand_name || nextCompany.company_name} submitted ticker ad "${created.campaign_name}" for Admin moderation.`,
          actionUrl: '/admin?tab=corporate_ads',
        });
      }

      return res.status(201).json({
        success: true,
        tickerCampaign: mapTickerCampaignRow(created, nextCompany),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.patch(
  '/ticker-campaigns/:id',
  requireCorporateAuth,
  async (req: Request, res: Response) => {
    try {
      const company = req.corporateCompany;
      const { id } = req.params;
      if (!UUID_RE.test(id || '')) {
        return res.status(400).json({ success: false, error: 'Invalid ticker campaign ID.' });
      }

      const { data: camp } = await supabaseAdmin
        .from('corporate_ticker_campaigns')
        .select(CORPORATE_TICKER_COLUMNS)
        .eq('id', id)
        .eq('company_id', company.id)
        .maybeSingle();

      if (!camp) {
        return res.status(404).json({ success: false, error: 'Ticker campaign not found.' });
      }

      const { action } = req.body || {};
      const nowIso = new Date().toISOString();

      if (action === 'pause') {
        if (camp.status !== 'Active') {
          return res.status(400).json({
            success: false,
            error: 'Only Active Sponsor Ticker campaigns can be paused.',
          });
        }
        const { data: updated } = await supabaseAdmin
          .from('corporate_ticker_campaigns')
          .update({ status: 'Paused', updated_at: nowIso })
          .eq('id', camp.id)
          .select(CORPORATE_TICKER_COLUMNS)
          .single();
        return res.json({ success: true, tickerCampaign: mapTickerCampaignRow(updated, company) });
      }

      if (action === 'resume') {
        if (camp.status !== 'Paused' || !camp.reviewed_at) {
          return res.status(400).json({
            success: false,
            error: 'Only previously Admin-approved Paused ticker campaigns can be resumed.',
          });
        }
        if (company.status !== 'Approved') {
          return res.status(403).json({
            success: false,
            error: 'Company must be Approved to resume Sponsor Ticker campaigns.',
          });
        }
        const activeSub = await getActiveSubscriptionForCompany(company.id);
        if (!activeSub || !isSubscriptionTickerEligible(activeSub)) {
          return res.status(403).json({
            success: false,
            error: 'Active plan with Sponsor Ticker eligibility is required to resume.',
          });
        }
        if (camp.expiry_date && new Date(camp.expiry_date).getTime() <= Date.now()) {
          return res.status(400).json({
            success: false,
            error: 'Ticker campaign duration has expired. Please create or renew a campaign.',
          });
        }
        const { count } = await supabaseAdmin
          .from('corporate_ticker_campaigns')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', company.id)
          .eq('status', 'Active');
        if ((count || 0) >= Number(activeSub.max_ticker_campaigns_snapshot || 1)) {
          return res.status(403).json({
            success: false,
            error: `Active Sponsor Ticker quota (${activeSub.max_ticker_campaigns_snapshot}) reached.`,
          });
        }

        const { data: updated } = await supabaseAdmin
          .from('corporate_ticker_campaigns')
          .update({
            status: 'Active',
            subscription_id: activeSub.id,
            updated_at: nowIso,
          })
          .eq('id', camp.id)
          .select(CORPORATE_TICKER_COLUMNS)
          .single();
        return res.json({ success: true, tickerCampaign: mapTickerCampaignRow(updated, company) });
      }

      if (!['Draft', 'Rejected', 'Paused', 'Pending Review'].includes(camp.status)) {
        return res.status(400).json({
          success: false,
          error: 'Pause the Sponsor Ticker campaign before editing.',
        });
      }

      const {
        campaignName,
        shortMessage,
        headline,
        fullDescription,
        destinationUrl,
        ctaLabel,
        requestedDurationDays,
        submitForReview,
        brandHighlightColor,
        applyColorToBrand = false,
      } = req.body || {};

      let cleanDestUrl = camp.destination_url;
      if (destinationUrl !== undefined) {
        const checked = sanitizeHttpUrl(destinationUrl);
        if (!checked) {
          return res.status(400).json({ success: false, error: 'Invalid destination URL.' });
        }
        cleanDestUrl = checked;
      }

      let nextTickerColor = camp.brand_highlight_color || '';
      if (brandHighlightColor !== undefined) {
        if (String(brandHighlightColor).trim() === '') {
          nextTickerColor = '';
        } else {
          const validHex = sanitizeHexColor(brandHighlightColor);
          if (!validHex) {
            return res.status(400).json({
              success: false,
              error: 'Brand highlight color must be a valid hex color (e.g. #2563EB).',
            });
          }
          nextTickerColor = validHex;
        }
      }

      const cleanShort =
        shortMessage !== undefined ? String(shortMessage).trim() : (camp.ticker_message ?? (camp as any).short_message ?? '');
      if (cleanShort.length < 5 || cleanShort.length > 140) {
        return res.status(400).json({
          success: false,
          error: 'Short ticker message must be between 5 and 140 characters.',
        });
      }

      const activeSub = await getActiveSubscriptionForCompany(company.id);
      if (submitForReview) {
        if (company.status !== 'Approved' || !activeSub || !isSubscriptionTickerEligible(activeSub)) {
          return res.status(403).json({
            success: false,
            error:
              'Approved company and active Sponsor Ticker plan eligibility are required to submit for review.',
          });
        }
        const { count } = await supabaseAdmin
          .from('corporate_ticker_campaigns')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', company.id)
          .neq('id', camp.id)
          .in('status', ['Pending Review', 'Approved', 'Active']);
        if ((count || 0) >= Number(activeSub.max_ticker_campaigns_snapshot || 1)) {
          return res.status(403).json({
            success: false,
            error: `Plan limit of ${activeSub.max_ticker_campaigns_snapshot} active/pending ticker campaigns reached.`,
          });
        }
      }

      let nextCompany = company;
      if (applyColorToBrand && nextTickerColor) {
        const { data: updatedCo } = await supabaseAdmin
          .from('corporate_accounts')
          .update({
            brand_highlight_color: nextTickerColor,
            updated_at: nowIso,
          })
          .eq('id', company.id)
          .select(CORPORATE_ACCOUNT_COLUMNS)
          .single();
        if (updatedCo) nextCompany = updatedCo;
      }

      const maxDuration = Number(
        activeSub?.ticker_campaign_duration_days_snapshot || camp.requested_duration_days || 30
      );
      const nextDuration =
        requestedDurationDays !== undefined
          ? Math.min(Math.max(1, Number(requestedDurationDays)), maxDuration)
          : camp.requested_duration_days;

      const nextStatus = submitForReview ? 'Pending Review' : 'Draft';

      const { data: updated, error } = await supabaseAdmin
        .from('corporate_ticker_campaigns')
        .update({
          campaign_name: campaignName ? String(campaignName).trim() : camp.campaign_name,
          ticker_message: cleanShort,
          headline: headline ? String(headline).trim() : camp.headline,
          full_description: fullDescription
            ? String(fullDescription).trim()
            : camp.full_description,
          destination_url: cleanDestUrl,
          cta_label: ctaLabel ? String(ctaLabel).trim().slice(0, 40) : camp.cta_label,
          requested_duration_days: nextDuration,
          brand_highlight_color: nextTickerColor,
          status: nextStatus,
          subscription_id: activeSub?.id || camp.subscription_id,
          rejection_reason: '',
          updated_at: nowIso,
        })
        .eq('id', camp.id)
        .select(CORPORATE_TICKER_COLUMNS)
        .single();

      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }

      if (nextStatus === 'Pending Review') {
        await dispatchCorporateAdminNotification({
          title: 'Sponsor Ticker Ad Submitted for Review',
          message: `${nextCompany.brand_name || nextCompany.company_name} submitted Sponsor Ticker "${updated.campaign_name}" for Admin approval.`,
          actionUrl: '/admin?tab=corporate_ads',
        });
      }

      return res.json({ success: true, tickerCampaign: mapTickerCampaignRow(updated, nextCompany) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.delete(
  '/ticker-campaigns/:id',
  requireCorporateAuth,
  async (req: Request, res: Response) => {
    try {
      const company = req.corporateCompany;
      const { id } = req.params;
      if (!UUID_RE.test(id || '')) {
        return res.status(400).json({ success: false, error: 'Invalid ticker campaign ID.' });
      }
      const { data: camp } = await supabaseAdmin
        .from('corporate_ticker_campaigns')
        .select('id, status')
        .eq('id', id)
        .eq('company_id', company.id)
        .maybeSingle();

      if (!camp) {
        return res.status(404).json({ success: false, error: 'Ticker campaign not found.' });
      }
      if (!['Draft', 'Rejected'].includes(camp.status)) {
        return res.status(400).json({
          success: false,
          error: 'Only Draft or Rejected ticker campaigns can be deleted.',
        });
      }

      await supabaseAdmin.from('corporate_ticker_campaigns').delete().eq('id', id);
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

// ============================================================================
// 6. ADMIN CORPORATE ADVERTISING MANAGEMENT & FINANCIAL REPORTING
// ============================================================================

corporateAdsRouter.get(
  '/admin/overview',
  requireCorporateAdmin,
  async (req: Request, res: Response) => {
    try {
      await expireOverdueRecords();
      const fromParam = String(req.query.from || '').trim();
      const toParam = String(req.query.to || '').trim();

      const [companiesRes, plansRes, subsRes, paymentsRes, campaignsRes, tickerRes] = await Promise.all([
        supabaseAdmin.from('corporate_accounts').select('id, status').limit(300),
        supabaseAdmin.from('corporate_subscription_plans').select('id, name, is_active').limit(50),
        supabaseAdmin.from('corporate_subscriptions').select('id, status, plan_id, plan_name_snapshot').limit(300),
        supabaseAdmin
          .from('corporate_payments')
          .select('id, plan_id, plan_name_snapshot, status, amount_naira, paid_at, created_at')
          .order('created_at', { ascending: false })
          .limit(300),
        supabaseAdmin
          .from('corporate_ad_campaigns')
          .select('id, status, impressions_count, clicks_count')
          .limit(300),
        supabaseAdmin
          .from('corporate_ticker_campaigns')
          .select(
            'id, status, impressions_count, bar_clicks_count, detail_views_count, website_clicks_count'
          )
          .limit(300),
      ]);

      const allPayments = paymentsRes.data || [];
      const fromTs = fromParam ? new Date(fromParam).getTime() : null;
      const toTs = toParam ? new Date(`${toParam}T23:59:59.999Z`).getTime() : null;

      const filteredPayments = allPayments.filter((p: any) => {
        const ts = new Date(p.paid_at || p.created_at).getTime();
        if (fromTs && !Number.isNaN(fromTs) && ts < fromTs) return false;
        if (toTs && !Number.isNaN(toTs) && ts > toTs) return false;
        return true;
      });

      const successfulPayments = filteredPayments.filter((p: any) => p.status === 'success');
      const pendingPayments = filteredPayments.filter((p: any) => p.status === 'pending');
      const failedPayments = filteredPayments.filter((p: any) => p.status === 'failed');

      const totalRevenueNaira = successfulPayments.reduce(
        (sum: number, p: any) => sum + Number(p.amount_naira || 0),
        0
      );
      const pendingAmountNaira = pendingPayments.reduce(
        (sum: number, p: any) => sum + Number(p.amount_naira || 0),
        0
      );
      const failedAmountNaira = failedPayments.reduce(
        (sum: number, p: any) => sum + Number(p.amount_naira || 0),
        0
      );

      // Revenue breakdown by plan
      const revByPlanMap = new Map<
        string,
        { planId: string; planName: string; revenueNaira: number; paymentCount: number }
      >();
      for (const p of successfulPayments) {
        const key = p.plan_id;
        const cur = revByPlanMap.get(key) || {
          planId: key,
          planName: p.plan_name_snapshot || key,
          revenueNaira: 0,
          paymentCount: 0,
        };
        cur.revenueNaira += Number(p.amount_naira || 0);
        cur.paymentCount += 1;
        revByPlanMap.set(key, cur);
      }

      const companies = companiesRes.data || [];
      const subs = subsRes.data || [];
      const campaigns = campaignsRes.data || [];
      const tickerRows = tickerRes.data || [];

      const totalImpressions = campaigns.reduce(
        (s: number, c: any) => s + Number(c.impressions_count || 0),
        0
      );
      const totalClicks = campaigns.reduce(
        (s: number, c: any) => s + Number(c.clicks_count || 0),
        0
      );

      const tickerTotalBarImpressions = tickerRows.reduce(
        (s: number, r: any) => s + Number(r.impressions_count ?? r.bar_impressions_count ?? 0),
        0
      );
      const tickerTotalBarClicks = tickerRows.reduce(
        (s: number, r: any) => s + Number(r.bar_clicks_count || 0),
        0
      );
      const tickerTotalDetailViews = tickerRows.reduce(
        (s: number, r: any) => s + Number(r.detail_views_count || 0),
        0
      );
      const tickerTotalWebsiteClicks = tickerRows.reduce(
        (s: number, r: any) => s + Number(r.website_clicks_count || 0),
        0
      );

      return res.json({
        success: true,
        overview: {
          totalRevenueNaira,
          successfulPaymentsCount: successfulPayments.length,
          pendingPaymentsCount: pendingPayments.length,
          pendingAmountNaira,
          failedPaymentsCount: failedPayments.length,
          failedAmountNaira,
          activeSubscriptionsCount: subs.filter((s: any) => s.status === 'active').length,
          expiredSubscriptionsCount: subs.filter((s: any) => s.status === 'expired').length,
          activeCampaignsCount: campaigns.filter((c: any) => c.status === 'Active').length,
          pendingCampaignsCount: campaigns.filter((c: any) => c.status === 'Pending Review').length,
          totalCompaniesCount: companies.length,
          pendingCompaniesCount: companies.filter((c: any) => c.status === 'Pending').length,
          approvedCompaniesCount: companies.filter((c: any) => c.status === 'Approved').length,
          rejectedCompaniesCount: companies.filter((c: any) => c.status === 'Rejected').length,
          suspendedCompaniesCount: companies.filter((c: any) => c.status === 'Suspended').length,
          activePlansCount: (plansRes.data || []).filter((p: any) => p.is_active).length,
          totalImpressions,
          totalClicks,
          ctr:
            totalImpressions > 0
              ? Number(((totalClicks / totalImpressions) * 100).toFixed(2))
              : 0,
          activeTickerCampaignsCount: tickerRows.filter((r: any) => r.status === 'Active').length,
          pendingTickerCampaignsCount: tickerRows.filter((r: any) => r.status === 'Pending Review').length,
          tickerStats: {
            totalTickerCampaigns: tickerRows.length,
            activeTickerCampaigns: tickerRows.filter((r: any) => r.status === 'Active').length,
            pendingTickerCampaigns: tickerRows.filter((r: any) => r.status === 'Pending Review').length,
            totalBarImpressions: tickerTotalBarImpressions,
            totalBarClicks: tickerTotalBarClicks,
            totalDetailViews: tickerTotalDetailViews,
            totalWebsiteClicks: tickerTotalWebsiteClicks,
          },
          revenueByPlan: Array.from(revByPlanMap.values()),
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.get(
  '/admin/companies',
  requireCorporateAdmin,
  async (req: Request, res: Response) => {
    try {
      const status = String(req.query.status || '').trim();
      const search = String(req.query.search || '').trim().toLowerCase();

      let q = supabaseAdmin
        .from('corporate_accounts')
        .select(CORPORATE_ACCOUNT_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(150);
      if (status && COMPANY_STATUSES.has(status)) {
        q = q.eq('status', status);
      }
      const { data, error } = await q;
      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }

      const rawCompanies = data || [];
      const authIds = Array.from(
        new Set(rawCompanies.map((c: any) => c.auth_user_id).filter(Boolean))
      );
      let grobaaxUserIds = new Set<string>();
      if (authIds.length > 0) {
        const { data: userMatches } = await supabaseAdmin
          .from('users')
          .select('id')
          .in('id', authIds);
        grobaaxUserIds = new Set((userMatches || []).map((u: any) => String(u.id)));
      }

      let rows = rawCompanies.map((c: any) =>
        mapCompanyRow(c, {
          accountSource: grobaaxUserIds.has(String(c.auth_user_id))
            ? 'grobaax_user'
            : 'external_signup',
        })
      );
      if (search) {
        rows = rows.filter(
          (c: any) =>
            c.companyName.toLowerCase().includes(search) ||
            c.brandName.toLowerCase().includes(search) ||
            c.officialEmail.toLowerCase().includes(search) ||
            c.industry.toLowerCase().includes(search)
        );
      }

      return res.json({ success: true, companies: rows });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.get(
  '/admin/companies/:id/document-url',
  requireCorporateAdmin,
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      if (!UUID_RE.test(id || '')) {
        return res.status(400).json({ success: false, error: 'Invalid company ID.' });
      }
      const { data: company } = await supabaseAdmin
        .from('corporate_accounts')
        .select('supporting_document_url, supporting_document_name')
        .eq('id', id)
        .maybeSingle();

      if (!company?.supporting_document_url) {
        return res.status(404).json({ success: false, error: 'No supporting document uploaded.' });
      }

      const { data: signed, error } = await supabaseAdmin.storage
        .from('corporate-verification-docs')
        .createSignedUrl(company.supporting_document_url, 600);

      if (error || !signed?.signedUrl) {
        return res.status(500).json({
          success: false,
          error: error?.message || 'Failed to generate signed document link.',
        });
      }

      return res.json({
        success: true,
        signedUrl: signed.signedUrl,
        fileName: company.supporting_document_name || 'Verification Document',
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.patch(
  '/admin/companies/:id/status',
  requireCorporateAdmin,
  async (req: Request, res: Response) => {
    try {
      const admin = req.authUser!;
      const { id } = req.params;
      if (!UUID_RE.test(id || '')) {
        return res.status(400).json({ success: false, error: 'Invalid company ID.' });
      }
      const { status, adminFeedback = '' } = req.body || {};
      if (!COMPANY_STATUSES.has(status)) {
        return res.status(400).json({ success: false, error: 'Invalid company status.' });
      }
      if ((status === 'Rejected' || status === 'Suspended') && String(adminFeedback).trim().length < 3) {
        return res.status(400).json({
          success: false,
          error: 'Please provide a clear reason/feedback when rejecting or suspending a company.',
        });
      }

      const nowIso = new Date().toISOString();
      const { data: updated, error } = await supabaseAdmin
        .from('corporate_accounts')
        .update({
          status,
          admin_feedback: String(adminFeedback || '').trim(),
          reviewed_by: admin.id,
          reviewer_name: admin.name,
          reviewed_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', id)
        .select(CORPORATE_ACCOUNT_COLUMNS)
        .single();

      if (error || !updated) {
        return res.status(404).json({ success: false, error: error?.message || 'Company not found.' });
      }

      // If rejected or suspended, suspend any active/approved School Blog AND Sponsor Ticker campaigns immediately
      if (status === 'Suspended' || status === 'Rejected') {
        await Promise.all([
          supabaseAdmin
            .from('corporate_ad_campaigns')
            .update({
              status: 'Suspended',
              admin_feedback: `Paused due to company status change (${status}).`,
              updated_at: nowIso,
            })
            .eq('company_id', id)
            .in('status', ['Active', 'Approved', 'Pending Review']),
          supabaseAdmin
            .from('corporate_ticker_campaigns')
            .update({
              status: 'Suspended',
              admin_feedback: `Paused due to company status change (${status}).`,
              updated_at: nowIso,
            })
            .eq('company_id', id)
            .in('status', ['Active', 'Approved', 'Pending Review']),
        ]);
      }

      await logCorporateAudit({
        actorUserId: admin.id,
        actorName: admin.name,
        actorRole: admin.managerRole || admin.role,
        action: `COMPANY_STATUS_${status.toUpperCase()}`,
        targetType: 'corporate_account',
        targetId: id,
        details: {
          companyName: updated.company_name,
          status,
          adminFeedback: String(adminFeedback || '').trim(),
        },
      });

      return res.json({ success: true, company: mapCompanyRow(updated) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.get(
  '/admin/plans',
  requireCorporateAdmin,
  async (_req: Request, res: Response) => {
    try {
      const { data, error } = await supabaseAdmin
        .from('corporate_subscription_plans')
        .select(CORPORATE_PLAN_COLUMNS)
        .order('sort_order', { ascending: true })
        .order('monthly_price_naira', { ascending: true })
        .limit(50);
      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }
      return res.json({ success: true, plans: (data || []).map(mapPlanRow) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.post(
  '/admin/plans',
  requireCorporateAdmin,
  async (req: Request, res: Response) => {
    try {
      const admin = req.authUser!;
      const {
        name,
        description = '',
        monthlyPriceNaira,
        durationDays = 30,
        maxActiveCampaigns = 1,
        campaignDurationDays = 30,
        placementEligibility = ['school_blog_article_footer'],
        sponsorTickerMode = 'none',
        maxTickerCampaigns = 0,
        tickerCampaignDurationDays = 30,
        tickerUpgradePriceNaira = 0,
        features = [],
        isActive = true,
        sortOrder = 1,
      } = req.body || {};

      if (!name || String(name).trim().length < 2) {
        return res.status(400).json({ success: false, error: 'Plan name is required.' });
      }
      const price = Number(monthlyPriceNaira);
      if (Number.isNaN(price) || price <= 0) {
        return res.status(400).json({ success: false, error: 'A valid positive price in Naira is required.' });
      }

      const cleanTickerMode = SPONSOR_TICKER_MODES.has(sponsorTickerMode)
        ? sponsorTickerMode
        : 'none';
      const parsedMaxTickers =
        cleanTickerMode === 'none' ? 0 : Math.max(1, Number(maxTickerCampaigns) || 1);
      const parsedTickerDuration = Math.max(1, Number(tickerCampaignDurationDays) || 30);
      const parsedUpgradePrice =
        cleanTickerMode === 'optional_upgrade'
          ? Math.max(0, Number(tickerUpgradePriceNaira) || 0)
          : 0;

      if (cleanTickerMode === 'optional_upgrade' && parsedUpgradePrice <= 0) {
        return res.status(400).json({
          success: false,
          error: 'Optional Sponsor Ticker Upgrade requires a positive upgrade price in Naira.',
        });
      }

      const planId = `corp_plan_${String(name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')}_${Date.now().toString(36)}`;

      const { data: created, error } = await supabaseAdmin
        .from('corporate_subscription_plans')
        .insert({
          id: planId,
          name: String(name).trim(),
          description: String(description).trim(),
          monthly_price_naira: price,
          currency: 'NGN',
          duration_days: Math.max(1, Number(durationDays) || 30),
          max_active_campaigns: Math.max(1, Number(maxActiveCampaigns) || 1),
          campaign_duration_days: Math.max(1, Number(campaignDurationDays) || 30),
          placement_eligibility:
            Array.isArray(placementEligibility) && placementEligibility.length > 0
              ? placementEligibility
              : ['school_blog_article_footer'],
          sponsor_ticker_mode: cleanTickerMode,
          max_ticker_campaigns: parsedMaxTickers,
          ticker_campaign_duration_days: parsedTickerDuration,
          ticker_upgrade_price_naira: parsedUpgradePrice,
          features: Array.isArray(features) ? features.filter(Boolean) : [],
          is_active: Boolean(isActive),
          sort_order: Number(sortOrder) || 1,
          created_by: admin.id,
          updated_by: admin.id,
        })
        .select(CORPORATE_PLAN_COLUMNS)
        .single();

      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }

      await logCorporateAudit({
        actorUserId: admin.id,
        actorName: admin.name,
        actorRole: admin.managerRole || admin.role,
        action: 'CORPORATE_PLAN_CREATED',
        targetType: 'corporate_subscription_plan',
        targetId: created.id,
        details: {
          name: created.name,
          monthlyPriceNaira: price,
          sponsorTickerMode: cleanTickerMode,
        },
      });

      return res.status(201).json({ success: true, plan: mapPlanRow(created) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.patch(
  '/admin/plans/:id',
  requireCorporateAdmin,
  async (req: Request, res: Response) => {
    try {
      const admin = req.authUser!;
      const { id } = req.params;
      const { data: existing } = await supabaseAdmin
        .from('corporate_subscription_plans')
        .select(CORPORATE_PLAN_COLUMNS)
        .eq('id', id)
        .maybeSingle();

      if (!existing) {
        return res.status(404).json({ success: false, error: 'Corporate plan not found.' });
      }

      const b = req.body || {};
      const nextPrice =
        b.monthlyPriceNaira !== undefined
          ? Number(b.monthlyPriceNaira)
          : Number(existing.monthly_price_naira);
      if (Number.isNaN(nextPrice) || nextPrice <= 0) {
        return res.status(400).json({ success: false, error: 'Price must be positive.' });
      }

      const nextTickerMode =
        b.sponsorTickerMode !== undefined && SPONSOR_TICKER_MODES.has(b.sponsorTickerMode)
          ? b.sponsorTickerMode
          : existing.sponsor_ticker_mode || 'none';
      const nextMaxTickers =
        nextTickerMode === 'none'
          ? 0
          : b.maxTickerCampaigns !== undefined
          ? Math.max(1, Number(b.maxTickerCampaigns) || 1)
          : Math.max(1, Number(existing.max_ticker_campaigns) || 1);
      const nextTickerDuration =
        b.tickerCampaignDurationDays !== undefined
          ? Math.max(1, Number(b.tickerCampaignDurationDays) || 30)
          : Number(existing.ticker_campaign_duration_days || 30);
      const nextUpgradePrice =
        nextTickerMode === 'optional_upgrade'
          ? b.tickerUpgradePriceNaira !== undefined
            ? Math.max(0, Number(b.tickerUpgradePriceNaira) || 0)
            : Number(existing.ticker_upgrade_price_naira || 0)
          : 0;

      if (nextTickerMode === 'optional_upgrade' && nextUpgradePrice <= 0) {
        return res.status(400).json({
          success: false,
          error: 'Optional Sponsor Ticker Upgrade requires a positive upgrade price in Naira.',
        });
      }

      const { data: updated, error } = await supabaseAdmin
        .from('corporate_subscription_plans')
        .update({
          name: b.name !== undefined ? String(b.name).trim() : existing.name,
          description:
            b.description !== undefined ? String(b.description).trim() : existing.description,
          monthly_price_naira: nextPrice,
          duration_days:
            b.durationDays !== undefined
              ? Math.max(1, Number(b.durationDays))
              : existing.duration_days,
          max_active_campaigns:
            b.maxActiveCampaigns !== undefined
              ? Math.max(1, Number(b.maxActiveCampaigns))
              : existing.max_active_campaigns,
          campaign_duration_days:
            b.campaignDurationDays !== undefined
              ? Math.max(1, Number(b.campaignDurationDays))
              : existing.campaign_duration_days,
          placement_eligibility: Array.isArray(b.placementEligibility)
            ? b.placementEligibility
            : existing.placement_eligibility,
          sponsor_ticker_mode: nextTickerMode,
          max_ticker_campaigns: nextMaxTickers,
          ticker_campaign_duration_days: nextTickerDuration,
          ticker_upgrade_price_naira: nextUpgradePrice,
          features: Array.isArray(b.features) ? b.features.filter(Boolean) : existing.features,
          is_active: b.isActive !== undefined ? Boolean(b.isActive) : existing.is_active,
          sort_order: b.sortOrder !== undefined ? Number(b.sortOrder) : existing.sort_order,
          updated_by: admin.id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select(CORPORATE_PLAN_COLUMNS)
        .single();

      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }

      await logCorporateAudit({
        actorUserId: admin.id,
        actorName: admin.name,
        actorRole: admin.managerRole || admin.role,
        action: 'CORPORATE_PLAN_UPDATED',
        targetType: 'corporate_subscription_plan',
        targetId: id,
        details: {
          name: updated.name,
          monthlyPriceNaira: nextPrice,
          isActive: updated.is_active,
          sponsorTickerMode: nextTickerMode,
        },
      });

      return res.json({ success: true, plan: mapPlanRow(updated) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.get(
  '/admin/subscriptions',
  requireCorporateAdmin,
  async (_req: Request, res: Response) => {
    try {
      await expireOverdueRecords();
      const { data, error } = await supabaseAdmin
        .from('corporate_subscriptions')
        .select(`${CORPORATE_SUBSCRIPTION_COLUMNS}, corporate_accounts(company_name, brand_name, official_email)`)
        .order('created_at', { ascending: false })
        .limit(150);
      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }
      return res.json({
        success: true,
        subscriptions: (data || []).map((row: any) => ({
          ...mapSubscriptionRow(row),
          companyName: row.corporate_accounts?.company_name || '',
          brandName: row.corporate_accounts?.brand_name || '',
          officialEmail: row.corporate_accounts?.official_email || '',
        })),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.get(
  '/admin/payments',
  requireCorporateAdmin,
  async (req: Request, res: Response) => {
    try {
      const status = String(req.query.status || '').trim();
      let q = supabaseAdmin
        .from('corporate_payments')
        .select(`${CORPORATE_PAYMENT_COLUMNS}, corporate_accounts(company_name, brand_name, official_email)`)
        .order('created_at', { ascending: false })
        .limit(150);
      if (status && ['pending', 'success', 'failed'].includes(status)) {
        q = q.eq('status', status);
      }
      const { data, error } = await q;
      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }
      return res.json({
        success: true,
        payments: (data || []).map((row: any) => ({
          ...mapPaymentRow(row),
          companyName: row.corporate_accounts?.company_name || '',
          brandName: row.corporate_accounts?.brand_name || '',
          officialEmail: row.corporate_accounts?.official_email || '',
        })),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.get(
  '/admin/campaigns',
  requireCorporateAdmin,
  async (req: Request, res: Response) => {
    try {
      await expireOverdueRecords();
      const status = String(req.query.status || '').trim();
      const search = String(req.query.search || '').trim().toLowerCase();

      let q = supabaseAdmin
        .from('corporate_ad_campaigns')
        .select(`${CORPORATE_CAMPAIGN_COLUMNS}, corporate_accounts(company_name, brand_name, status, logo_url, brand_highlight_color)`)
        .order('created_at', { ascending: false })
        .limit(150);

      if (status && CAMPAIGN_STATUSES.has(status)) {
        q = q.eq('status', status);
      }

      const { data, error } = await q;
      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }

      let rows = (data || []).map((row: any) => mapCampaignRow(row));
      if (search) {
        rows = rows.filter(
          (c: any) =>
            c.campaignName.toLowerCase().includes(search) ||
            c.headline.toLowerCase().includes(search) ||
            c.companyName.toLowerCase().includes(search) ||
            c.brandName.toLowerCase().includes(search)
        );
      }

      return res.json({ success: true, campaigns: rows });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.patch(
  '/admin/campaigns/:id/review',
  requireCorporateAdmin,
  async (req: Request, res: Response) => {
    try {
      const admin = req.authUser!;
      const { id } = req.params;
      if (!UUID_RE.test(id || '')) {
        return res.status(400).json({ success: false, error: 'Invalid campaign ID.' });
      }

      const { action, rejectionReason = '', adminFeedback = '' } = req.body || {};
      const { data: camp } = await supabaseAdmin
        .from('corporate_ad_campaigns')
        .select(`${CORPORATE_CAMPAIGN_COLUMNS}, corporate_accounts(id, status, company_name)`)
        .eq('id', id)
        .maybeSingle();

      if (!camp) {
        return res.status(404).json({ success: false, error: 'Campaign not found.' });
      }

      const now = new Date();
      const nowIso = now.toISOString();
      let updates: any = {
        reviewed_by: admin.id,
        reviewer_name: admin.name,
        reviewed_at: nowIso,
        updated_at: nowIso,
      };

      if (action === 'approve' || action === 'activate') {
        const corpAccount = Array.isArray((camp as any).corporate_accounts)
          ? (camp as any).corporate_accounts[0]
          : (camp as any).corporate_accounts;
        if (corpAccount?.status !== 'Approved') {
          return res.status(400).json({
            success: false,
            error: 'Cannot activate campaign because the company is not Approved.',
          });
        }
        const activeSub = await getActiveSubscriptionForCompany(camp.company_id);
        if (!activeSub) {
          return res.status(400).json({
            success: false,
            error: 'Cannot activate campaign because the company has no active subscription.',
          });
        }
        const { count } = await supabaseAdmin
          .from('corporate_ad_campaigns')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', camp.company_id)
          .neq('id', camp.id)
          .eq('status', 'Active');
        if ((count || 0) >= Number(activeSub.max_active_campaigns_snapshot || 1)) {
          return res.status(400).json({
            success: false,
            error: `Company already has ${activeSub.max_active_campaigns_snapshot} active campaign(s) on their current plan.`,
          });
        }

        const durationDays = Math.min(
          Number(camp.requested_duration_days || 30),
          Number(activeSub.campaign_duration_days_snapshot || 30)
        );
        const rawEnd = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
        const subEnd = new Date(activeSub.expiry_date);
        const finalExpiry = rawEnd.getTime() > subEnd.getTime() ? subEnd : rawEnd;

        updates = {
          ...updates,
          subscription_id: activeSub.id,
          status: 'Active',
          start_date: camp.start_date || nowIso,
          expiry_date: camp.expiry_date && new Date(camp.expiry_date) > now ? camp.expiry_date : finalExpiry.toISOString(),
          rejection_reason: '',
          admin_feedback: String(adminFeedback || 'Approved for School Blog placement.').trim(),
        };
      } else if (action === 'reject') {
        if (String(rejectionReason).trim().length < 3) {
          return res.status(400).json({
            success: false,
            error: 'A rejection reason is required when rejecting a campaign.',
          });
        }
        updates = {
          ...updates,
          status: 'Rejected',
          rejection_reason: String(rejectionReason).trim(),
          admin_feedback: String(rejectionReason).trim(),
        };
      } else if (action === 'pause') {
        updates = {
          ...updates,
          status: 'Paused',
          admin_feedback: String(adminFeedback || 'Paused by administrator.').trim(),
        };
      } else if (action === 'suspend' || action === 'remove') {
        updates = {
          ...updates,
          status: 'Suspended',
          rejection_reason: String(rejectionReason || adminFeedback || 'Removed by administrator.').trim(),
          admin_feedback: String(adminFeedback || rejectionReason || 'Suspended by administrator.').trim(),
        };
      } else {
        return res.status(400).json({ success: false, error: 'Unsupported review action.' });
      }

      const { data: updated, error } = await supabaseAdmin
        .from('corporate_ad_campaigns')
        .update(updates)
        .eq('id', id)
        .select(`${CORPORATE_CAMPAIGN_COLUMNS}, corporate_accounts(company_name, brand_name, status, logo_url, brand_highlight_color)`)
        .single();

      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }

      const updatedCorpAccount = Array.isArray((updated as any).corporate_accounts)
        ? (updated as any).corporate_accounts[0]
        : (updated as any).corporate_accounts;

      await logCorporateAudit({
        actorUserId: admin.id,
        actorName: admin.name,
        actorRole: admin.managerRole || admin.role,
        action: `CAMPAIGN_${String(action).toUpperCase()}`,
        targetType: 'corporate_ad_campaign',
        targetId: id,
        details: {
          campaignName: updated.campaign_name,
          companyName: updatedCorpAccount?.company_name,
          status: updated.status,
          rejectionReason: updated.rejection_reason,
        },
      });

      return res.json({ success: true, campaign: mapCampaignRow(updated) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.get(
  '/admin/audit-logs',
  requireCorporateAdmin,
  async (_req: Request, res: Response) => {
    try {
      const { data, error } = await supabaseAdmin
        .from('corporate_ad_audit_logs')
        .select(CORPORATE_AUDIT_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }
      return res.json({ success: true, logs: data || [] });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

// ============================================================================
// 7. ADMIN SPONSOR TICKER MODERATION & MANAGEMENT
// ============================================================================

corporateAdsRouter.get(
  '/admin/ticker-campaigns',
  requireCorporateAdmin,
  async (req: Request, res: Response) => {
    try {
      await expireOverdueRecords();
      const status = String(req.query.status || '').trim();
      const search = String(req.query.search || '').trim().toLowerCase();

      let q = supabaseAdmin
        .from('corporate_ticker_campaigns')
        .select(`${CORPORATE_TICKER_COLUMNS}, corporate_accounts(company_name, brand_name, status, brand_highlight_color)`)
        .order('created_at', { ascending: false })
        .limit(150);

      if (status && CAMPAIGN_STATUSES.has(status)) {
        q = q.eq('status', status);
      }

      const { data, error } = await q;
      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }

      let rows = (data || []).map((row: any) => mapTickerCampaignRow(row));
      if (search) {
        rows = rows.filter(
          (c: any) =>
            c.campaignName.toLowerCase().includes(search) ||
            c.shortMessage.toLowerCase().includes(search) ||
            c.headline.toLowerCase().includes(search) ||
            c.companyName.toLowerCase().includes(search) ||
            c.brandName.toLowerCase().includes(search)
        );
      }

      return res.json({ success: true, tickerCampaigns: rows });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.patch(
  '/admin/ticker-campaigns/:id/review',
  requireCorporateAdmin,
  async (req: Request, res: Response) => {
    try {
      const admin = req.authUser!;
      const { id } = req.params;
      if (!UUID_RE.test(id || '')) {
        return res.status(400).json({ success: false, error: 'Invalid ticker campaign ID.' });
      }

      const { action, rejectionReason = '', adminFeedback = '' } = req.body || {};
      const { data: camp } = await supabaseAdmin
        .from('corporate_ticker_campaigns')
        .select(`${CORPORATE_TICKER_COLUMNS}, corporate_accounts(id, status, company_name)`)
        .eq('id', id)
        .maybeSingle();

      if (!camp) {
        return res.status(404).json({ success: false, error: 'Ticker campaign not found.' });
      }

      const now = new Date();
      const nowIso = now.toISOString();
      let updates: any = {
        reviewed_by: admin.id,
        reviewer_name: admin.name,
        reviewed_at: nowIso,
        updated_at: nowIso,
      };

      if (action === 'approve' || action === 'activate') {
        const tickerCorpAccount = Array.isArray((camp as any).corporate_accounts)
          ? (camp as any).corporate_accounts[0]
          : (camp as any).corporate_accounts;
        if (tickerCorpAccount?.status !== 'Approved') {
          return res.status(400).json({
            success: false,
            error: 'Cannot activate ticker ad because the company is not Approved.',
          });
        }
        const activeSub = await getActiveSubscriptionForCompany(camp.company_id);
        if (!activeSub || !isSubscriptionTickerEligible(activeSub)) {
          return res.status(400).json({
            success: false,
            error:
              'Cannot activate Sponsor Ticker ad because the company has no active subscription with Sponsor Ticker eligibility.',
          });
        }

        const { count } = await supabaseAdmin
          .from('corporate_ticker_campaigns')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', camp.company_id)
          .neq('id', camp.id)
          .eq('status', 'Active');
        if ((count || 0) >= Number(activeSub.max_ticker_campaigns_snapshot || 1)) {
          return res.status(400).json({
            success: false,
            error: `Company already has ${activeSub.max_ticker_campaigns_snapshot} active Sponsor Ticker campaign(s) on their current plan.`,
          });
        }

        const durationDays = Math.min(
          Number(camp.requested_duration_days || 30),
          Number(activeSub.ticker_campaign_duration_days_snapshot || 30)
        );
        const rawEnd = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
        const subEnd = new Date(activeSub.expiry_date);
        const finalExpiry = rawEnd.getTime() > subEnd.getTime() ? subEnd : rawEnd;

        updates = {
          ...updates,
          subscription_id: activeSub.id,
          status: 'Active',
          start_date: camp.start_date || nowIso,
          expiry_date:
            camp.expiry_date && new Date(camp.expiry_date) > now
              ? camp.expiry_date
              : finalExpiry.toISOString(),
          rejection_reason: '',
          admin_feedback: String(
            adminFeedback || 'Approved for Grobaax Student Sponsor Ticker.'
          ).trim(),
        };
      } else if (action === 'reject') {
        if (String(rejectionReason).trim().length < 3) {
          return res.status(400).json({
            success: false,
            error: 'A rejection reason is required when rejecting a Sponsor Ticker ad.',
          });
        }
        updates = {
          ...updates,
          status: 'Rejected',
          rejection_reason: String(rejectionReason).trim(),
          admin_feedback: String(rejectionReason).trim(),
        };
      } else if (action === 'pause') {
        updates = {
          ...updates,
          status: 'Paused',
          admin_feedback: String(adminFeedback || 'Paused by administrator.').trim(),
        };
      } else if (action === 'suspend' || action === 'remove') {
        updates = {
          ...updates,
          status: 'Suspended',
          rejection_reason: String(
            rejectionReason || adminFeedback || 'Removed by administrator.'
          ).trim(),
          admin_feedback: String(
            adminFeedback || rejectionReason || 'Suspended by administrator.'
          ).trim(),
        };
      } else {
        return res.status(400).json({ success: false, error: 'Unsupported review action.' });
      }

      const { data: updated, error } = await supabaseAdmin
        .from('corporate_ticker_campaigns')
        .update(updates)
        .eq('id', id)
        .select(`${CORPORATE_TICKER_COLUMNS}, corporate_accounts(company_name, brand_name, status, brand_highlight_color)`)
        .single();

      if (error) {
        return res.status(500).json({ success: false, error: error.message });
      }

      const updatedTickerCorpAccount = Array.isArray((updated as any).corporate_accounts)
        ? (updated as any).corporate_accounts[0]
        : (updated as any).corporate_accounts;

      await logCorporateAudit({
        actorUserId: admin.id,
        actorName: admin.name,
        actorRole: admin.managerRole || admin.role,
        action: `TICKER_CAMPAIGN_${String(action).toUpperCase()}`,
        targetType: 'corporate_ticker_campaign',
        targetId: id,
        details: {
          campaignName: updated.campaign_name,
          companyName: updatedTickerCorpAccount?.company_name,
          status: updated.status,
          rejectionReason: updated.rejection_reason,
        },
      });

      return res.json({ success: true, tickerCampaign: mapTickerCampaignRow(updated) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

corporateAdsRouter.delete(
  '/admin/ticker-campaigns/:id',
  requireCorporateAdmin,
  async (req: Request, res: Response) => {
    try {
      const admin = req.authUser!;
      const { id } = req.params;
      if (!UUID_RE.test(id || '')) {
        return res.status(400).json({ success: false, error: 'Invalid ticker campaign ID.' });
      }

      const { data: existing } = await supabaseAdmin
        .from('corporate_ticker_campaigns')
        .select('id, campaign_name')
        .eq('id', id)
        .maybeSingle();

      if (!existing) {
        return res.status(404).json({ success: false, error: 'Ticker campaign not found.' });
      }

      await supabaseAdmin.from('corporate_ticker_campaigns').delete().eq('id', id);

      await logCorporateAudit({
        actorUserId: admin.id,
        actorName: admin.name,
        actorRole: admin.managerRole || admin.role,
        action: 'TICKER_CAMPAIGN_DELETED',
        targetType: 'corporate_ticker_campaign',
        targetId: id,
        details: { campaignName: existing.campaign_name },
      });

      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);
