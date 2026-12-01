import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { File } from 'expo-file-system';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../config';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

export type Trade = 'vent' | 'heat' | 'san';

export type Profile = { id: string; full_name: string; email: string | null; role: 'admin' | 'worker'; active: boolean };
export type Site = { id: string; name_de: string; name_cz: string; address: string; trades: Trade[]; leader: string | null; image_url: string | null; active: boolean };
export type Plan = { id: string; site_id: string; name: string; path: string; size_bytes: number | null; created_at: string };
export type Attendance = {
  id: string; user_id: string; site_id: string | null; work_date: string; start_time: string; end_time: string; break_min: number;
  hours: number; corrected: boolean; original: { start_time: string; end_time: string; break_min: number; site_id: string | null } | null;
};
export type DiaryEntry = { id: string; site_id: string; user_id: string; entry_date: string; note: string | null; problems: string | null; photos: string[]; created_at: string };
export type Message = { id: string; title: string; body: string | null; important: boolean; created_at: string };
export type WebProject = {
  id: string; title_de: string; title_cz: string; place: string | null; trades: Trade[]; text_de: string | null; text_cz: string | null;
  client: string | null; period_de: string | null; period_cz: string | null; photos: string[]; published: boolean; sort: number;
};
export type WebPost = {
  id: string; category: 'project' | 'jobs' | 'company'; date_de: string | null; date_cz: string | null; title_de: string; title_cz: string;
  text_de: string | null; text_cz: string | null; photo: string | null; published: boolean; created_at: string;
};

/** Nahraje místní soubor (uri z výběru fotky / dokumentu) do Supabase Storage. Vrací cestu v bucketu. */
export async function uploadFile(bucket: string, folder: string, uri: string, contentType: string, ext: string): Promise<string> {
  const bytes = await new File(uri).bytes();
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, bytes, { contentType, upsert: false });
  if (error) throw error;
  return path;
}

export function publicUrl(bucket: string, path: string): string {
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export async function signedUrl(bucket: string, path: string, seconds = 3600): Promise<string | null> {
  const { data } = await supabase.storage.from(bucket).createSignedUrl(path, seconds);
  return data ? data.signedUrl : null;
}
