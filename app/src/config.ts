// Supabase připojení. Anon klíč je veřejný (chrání ho RLS pravidla v databázi).
// Hodnoty se dají přepsat proměnnými EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY při sestavení.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://DOPLNIT.supabase.co';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'DOPLNIT';
export const TIMEZONE = 'Europe/Berlin';
