import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { signedUrl } from './supabase';

export type Picked = { uri: string; mime: string; ext: string; name?: string; size?: number };

function extOf(uri: string, mime?: string | null): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'application/pdf') return 'pdf';
  const m = /\.([a-zA-Z0-9]{2,4})(\?|$)/.exec(uri);
  return m ? m[1].toLowerCase() : 'jpg';
}

export async function pickPhotos(camera: boolean): Promise<Picked[]> {
  if (camera) {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) return [];
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (r.canceled) return [];
    return r.assets.map((a) => ({ uri: a.uri, mime: a.mimeType ?? 'image/jpeg', ext: extOf(a.uri, a.mimeType) }));
  }
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 10, quality: 0.6 });
  if (r.canceled) return [];
  return r.assets.map((a) => ({ uri: a.uri, mime: a.mimeType ?? 'image/jpeg', ext: extOf(a.uri, a.mimeType) }));
}

export async function pickPdf(): Promise<Picked | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets.length) return null;
  const a = r.assets[0];
  return { uri: a.uri, mime: a.mimeType ?? 'application/pdf', ext: 'pdf', name: a.name, size: a.size ?? undefined };
}

/** Stáhne soubor z privátního bucketu a nabídne ho k otevření (PDF prohlížeč apod.). */
export async function openStored(bucket: string, path: string, fileName: string, mime: string) {
  const url = await signedUrl(bucket, path, 600);
  if (!url) throw new Error('no url');
  const safe = fileName.replace(/[^\w.\-]+/g, '_');
  const target = new File(Paths.cache, safe);
  if (target.exists) target.delete();
  const f = await File.downloadFileAsync(url, target);
  await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: fileName });
}

/** Uloží base64 obsah do souboru a otevře dialog pro sdílení / uložení. */
export async function shareBase64(fileName: string, base64: string, mime: string) {
  const f = new File(Paths.cache, fileName);
  f.create({ overwrite: true });
  await f.write(base64, { encoding: 'base64' });
  await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: fileName });
}
