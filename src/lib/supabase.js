import { createClient } from '@supabase/supabase-js';

/** Normalize a pasted Supabase URL so a dashboard URL falls back to the project's API origin. */
function normalizeSupabaseUrl(raw) {
  const trimmed = raw?.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  const dash = trimmed.match(/^https?:\/\/supabase\.com\/dashboard\/project\/([a-z0-9-]+)(?:\/|$)/i);
  if (dash) {
    const fixed = `https://${dash[1]}.supabase.co`;
    console.warn(`VITE_SUPABASE_URL is a Supabase Dashboard URL; using ${fixed} instead. Update VITE_SUPABASE_URL to the Project API URL.`);
    return fixed;
  }
  return trimmed;
}

const url = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL);
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const supabase = url && key ? createClient(url, key) : null;
