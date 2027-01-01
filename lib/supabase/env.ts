/**
 * Supabase settings. Both are public by design: the publishable key only allows
 * what row level security allows. Missing values mean accounts are switched off
 * (the guest flow keeps working).
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const accountsEnabled = SUPABASE_URL !== "" && SUPABASE_PUBLISHABLE_KEY !== "";
