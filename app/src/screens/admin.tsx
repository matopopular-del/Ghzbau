import React, { useMemo, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Share, Switch, Text, View } from 'react-native';
import * as XLSX from 'xlsx';
import { Btn, C, Card, Chip, Empty, Field, H2, Icon, Loading, Muted, Screen, Seg, StoredImage, Trades, useToast } from '../components/ui';
import { ScreenDef, Shell, TabDef, useNav } from '../components/shell';
import { useAuth } from '../lib/auth';
import { pickPdf, pickPhotos, shareBase64 } from '../lib/files';
import { useLang } from '../lib/i18n';
import { Attendance, DiaryEntry, Message, Plan, Profile, publicUrl, Site, supabase, Trade, uploadFile, WebPost, WebProject } from '../lib/supabase';
import { addDays, dowIndex, fmtDate, fmtH, fmtShort, hhmm, isoWeek, mondayOf, today } from '../lib/time';
import { must, useLoad } from '../lib/useLoad';

const TRADES: Trade[] = ['vent', 'heat', 'san'];

// ---------------- DASHBOARD ----------------
function Dash() {
  const { t, lang } = useLang();
  const nav = useNav();
  const d = useLoad(async () => {
    const [people, att, sites, probs, proj, diary, inq] = await Promise.all([
      supabase.from('profiles').select('id, full_name').eq('role', 'worker').eq('active', true),
      supabase.from('attendance').select('user_id').eq('work_date', today()),
      supabase.from('sites').select('id, name_cz, name_de').eq('active', true),
      supabase.from('diary_entries').select('id').not('problems', 'is', null).gte('entry_date', addDays(today(), -7)),
      supabase.from('web_projects').select('id').eq('published', true),
      supabase.from('diary_entries').select('*').order('created_at', { ascending: false }).limit(6),
      supabase.from('inquiries').select('id', { count: 'exact', head: true }).eq('done', false),
    ]);
    return { people: must(people) as any[], att: must(att) as any[], sites: must(sites) as any[], probs: must(probs) as any[], proj: must(proj) as any[], diary: must(diary) as DiaryEntry[], inq: inq.count ?? 0 };
  });
  if (d.loading || !d.data) return <Loading />;
  const x = d.data;
  const tiles = [
    { v: `${new Set(x.att.map((a) => a.user_id)).size}/${x.people.length}`, l: t.sToday, bg: C.navy, fg: '#fff', go: () => nav.setTab('people') },
    { v: String(x.sites.length), l: t.sSites, bg: '#fff', fg: C.text, go: () => nav.setTab('sites') },
    { v: String(x.probs.length), l: t.sProblems, bg: C.yellow, fg: C.text, go: () => nav.setTab('sites') },
    { v: String(x.proj.length), l: t.sWeb, bg: C.purple, fg: '#fff', go: () => nav.setTab('web') },
  ];
  const nameOf = (id: string) => x.people.find((p) => p.id === id)?.full_name ?? '';
  const siteOf = (id: string) => { const s = x.sites.find((p) => p.id === id); return s ? (lang === 'de' ? s.name_de : s.name_cz) : ''; };
  return (
    <Screen>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {tiles.map((tl) => (
          <Pressable key={tl.l} onPress={tl.go} style={{ width: '48%', minHeight: 96, borderRadius: 16, padding: 16, backgroundColor: tl.bg, justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 28, fontWeight: '800', color: tl.fg }}>{tl.v}</Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: tl.fg, opacity: 0.85 }}>{tl.l}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn kind="primary" small title={'+ ' + t.addProject} onPress={() => nav.push('webEdit', { kind: 'project' })} style={{ flex: 1 }} />
        <Btn kind="yellow" small title={'+ ' + t.addPost} onPress={() => nav.push('webEdit', { kind: 'post' })} style={{ flex: 1 }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn kind="dark" small icon="people" title={t.accounts} onPress={() => nav.push('accounts')} style={{ flex: 1 }} />
        <Btn kind="dark" small icon="news" title={t.inquiries + (x.inq ? ` (${x.inq})` : '')} onPress={() => nav.push('inquiries')} style={{ flex: 1 }} />
      </View>
      <H2>{t.latestDiary}</H2>
      {x.diary.map((e) => (
        <Card key={e.id} style={[{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 10 }, e.problems ? { borderLeftWidth: 4, borderLeftColor: C.yellow } : null]}>
          <StoredImage bucket="diary" path={e.photos[0] ?? null} style={{ width: 64, height: 64, borderRadius: 12 }} />
          <View style={{ flex: 1, gap: 3 }}>
            <Muted>{fmtShort(e.entry_date)} · {siteOf(e.site_id)} · {nameOf(e.user_id)}</Muted>
            <Text numberOfLines={2} style={{ fontSize: 14 }}>{e.problems ? t.problem + ': ' + e.problems : e.note || '—'}</Text>
          </View>
        </Card>
      ))}
      {!x.diary.length ? <Empty text={t.noData} /> : null}
    </Screen>
  );
}

// ---------------- WEB (CMS) ----------------
function Web() {
  const { t, lang } = useLang();
  const nav = useNav();
  const [mode, setMode] = useState('project');
  const proj = useLoad(async () => must(await supabase.from('web_projects').select('*').order('sort').order('created_at', { ascending: false })) as WebProject[]);
  const posts = useLoad(async () => must(await supabase.from('web_posts').select('*').order('created_at', { ascending: false })) as WebPost[]);
  const items = mode === 'project'
    ? (proj.data ?? []).map((p) => ({ id: p.id, img: p.photos[0] ?? null, title: lang === 'de' ? p.title_de : p.title_cz || p.title_de, meta: p.place ?? '', pub: p.published }))
    : (posts.data ?? []).map((p) => ({ id: p.id, img: p.photo, title: lang === 'de' ? p.title_de : p.title_cz || p.title_de, meta: t[p.category === 'project' ? 'catProject' : p.category === 'jobs' ? 'catJobs' : 'catCompany'], pub: p.published }));
  return (
    <Screen>
      <Seg items={[{ key: 'project', label: `${t.projects} (${proj.data?.length ?? 0})` }, { key: 'post', label: `${t.posts} (${posts.data?.length ?? 0})` }]} value={mode} onChange={setMode} />
      <Btn title={'+ ' + (mode === 'project' ? t.addProject : t.addPost)} onPress={() => nav.push('webEdit', { kind: mode, onDone: () => { proj.reload(); posts.reload(); } })} />
      {(mode === 'project' ? proj.loading : posts.loading) ? <Loading /> : items.map((w) => (
        <Pressable key={w.id} onPress={() => nav.push('webEdit', { kind: mode, id: w.id, onDone: () => { proj.reload(); posts.reload(); } })}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 }}>
            <StoredImage bucket="web" path={w.img} style={{ width: 64, height: 64, borderRadius: 12 }} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontWeight: '800', fontSize: 15 }} numberOfLines={2}>{w.title}</Text>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Text style={{ fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden', backgroundColor: w.pub ? '#E3F6EA' : C.soft, color: w.pub ? '#1E7A43' : C.muted }}>{w.pub ? t.published : t.draft}</Text>
                <Muted style={{ flex: 1 }}>{w.meta}</Muted>
              </View>
            </View>
            <Icon name="edit" size={20} />
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

type Draft = {
  title_de: string; title_cz: string; text_de: string; text_cz: string; place: string; trades: Trade[]; client: string; period_de: string; period_cz: string;
  photos: string[]; published: boolean; category: 'project' | 'jobs' | 'company'; date_de: string; date_cz: string;
};
const emptyDraft: Draft = { title_de: '', title_cz: '', text_de: '', text_cz: '', place: '', trades: [], client: '', period_de: '', period_cz: '', photos: [], published: true, category: 'project', date_de: '', date_cz: '' };

function WebEdit({ kind, id, onDone }: { kind: 'project' | 'post'; id?: string; onDone?: () => void }) {
  const { t } = useLang();
  const nav = useNav();
  const toast = useToast();
  const table = kind === 'project' ? 'web_projects' : 'web_posts';
  const [d, setD] = useState<Draft | null>(id ? null : { ...emptyDraft });
  const [tl, setTl] = useState<'de' | 'cz'>('de');
  const [busy, setBusy] = useState(false);
  useLoad(async () => {
    if (!id) return null;
    const row: any = must(await supabase.from(table).select('*').eq('id', id).single());
    setD({ ...emptyDraft, ...Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v ?? (emptyDraft as any)[k]])), photos: kind === 'project' ? row.photos ?? [] : row.photo ? [row.photo] : [] });
    return row;
  }, [id]);
  if (!d) return <Loading />;
  const up = (p: Partial<Draft>) => setD({ ...d, ...p });
  const addPhoto = async () => {
    try {
      const picked = await pickPhotos(false);
      setBusy(true);
      const urls: string[] = [];
      for (const p of picked) urls.push(publicUrl('web', await uploadFile('web', kind, p.uri, p.mime, p.ext)));
      setD((x) => (x ? { ...x, photos: kind === 'post' ? urls.slice(0, 1).concat(x.photos).slice(0, 1) : x.photos.concat(urls) } : x));
    } catch { toast(t.error); } finally { setBusy(false); }
  };
  const save = async () => {
    if (!d.title_de.trim() && !d.title_cz.trim()) return toast(t.title + '?');
    setBusy(true);
    try {
      const base = { title_de: d.title_de || d.title_cz, title_cz: d.title_cz || d.title_de, text_de: d.text_de || null, text_cz: d.text_cz || null, published: d.published };
      const row: Record<string, unknown> = kind === 'project'
        ? { ...base, place: d.place || null, trades: d.trades, client: d.client || null, period_de: d.period_de || null, period_cz: d.period_cz || null, photos: d.photos }
        : { ...base, category: d.category, date_de: d.date_de || null, date_cz: d.date_cz || null, photo: d.photos[0] ?? null };
      const res = id ? await supabase.from(table).update(row).eq('id', id) : await supabase.from(table).insert(row);
      if (res.error) throw res.error;
      toast(t.saved); onDone?.(); nav.pop();
    } catch (e: any) { toast(t.error + ': ' + (e?.message ?? '')); } finally { setBusy(false); }
  };
  const del = () => Alert.alert(t.delete, t.confirmDelete, [
    { text: t.cancel, style: 'cancel' },
    { text: t.delete, style: 'destructive', onPress: async () => { const { error } = await supabase.from(table).delete().eq('id', id!); if (error) return toast(t.error); toast(t.deleted); onDone?.(); nav.pop(); } },
  ]);
  return (
    <Screen>
      <Text style={{ fontSize: 13, fontWeight: '700' }}>{t.photos}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {d.photos.map((p, i) => (
          <View key={p} style={{ width: '31.5%', aspectRatio: 1 }}>
            <StoredImage bucket="web" path={p} style={{ width: '100%', height: '100%', borderRadius: 12 }} />
            {i === 0 ? <Text style={{ position: 'absolute', left: 4, bottom: 4, backgroundColor: C.yellow, fontSize: 10, fontWeight: '800', paddingHorizontal: 6, borderRadius: 5, overflow: 'hidden' }}>{t.cover}</Text> : null}
            <Pressable accessibilityLabel={t.delete} onPress={() => up({ photos: d.photos.filter((_, j) => j !== i) })} style={{ position: 'absolute', top: 4, right: 4, width: 30, height: 30, borderRadius: 8, backgroundColor: 'rgba(28,30,51,0.75)', alignItems: 'center', justifyContent: 'center' }}><Icon name="x" color="#fff" size={16} /></Pressable>
          </View>
        ))}
        <Pressable onPress={addPhoto} disabled={busy} style={{ width: '31.5%', aspectRatio: 1, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: C.purple2, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}>
          <Text style={{ color: C.purple, fontWeight: '800' }}>+ {t.addPhoto}</Text>
        </Pressable>
      </View>
      <Seg items={[{ key: 'de', label: 'Deutsch' }, { key: 'cz', label: 'Čeština' }]} value={tl} onChange={(k) => setTl(k as 'de' | 'cz')} />
      <Field label={`${t.title} (${tl.toUpperCase()})`} value={tl === 'de' ? d.title_de : d.title_cz} onChange={(v) => up(tl === 'de' ? { title_de: v } : { title_cz: v })} />
      {kind === 'project' ? (
        <>
          <Field label={t.place} value={d.place} onChange={(v) => up({ place: v })} />
          <Text style={{ fontSize: 13, fontWeight: '700' }}>{t.trades}</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {TRADES.map((k) => <Chip key={k} label={t[k]} active={d.trades.includes(k)} onPress={() => up({ trades: d.trades.includes(k) ? d.trades.filter((x) => x !== k) : d.trades.concat([k]) })} />)}
          </View>
          <Field label={t.client} value={d.client} onChange={(v) => up({ client: v })} />
          <Field label={`${t.period} (${tl.toUpperCase()})`} value={tl === 'de' ? d.period_de : d.period_cz} onChange={(v) => up(tl === 'de' ? { period_de: v } : { period_cz: v })} />
        </>
      ) : (
        <>
          <Text style={{ fontSize: 13, fontWeight: '700' }}>{t.category}</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {(['project', 'jobs', 'company'] as const).map((k) => <Chip key={k} label={t[k === 'project' ? 'catProject' : k === 'jobs' ? 'catJobs' : 'catCompany']} active={d.category === k} onPress={() => up({ category: k })} />)}
          </View>
          <Field label={`${t.date} (${tl.toUpperCase()})`} value={tl === 'de' ? d.date_de : d.date_cz} onChange={(v) => up(tl === 'de' ? { date_de: v } : { date_cz: v })} placeholder={tl === 'de' ? 'z. B. Dezember 2026' : 'např. prosinec 2026'} />
        </>
      )}
      <Field label={`${t.text} (${tl.toUpperCase()})`} value={tl === 'de' ? d.text_de : d.text_cz} onChange={(v) => up(tl === 'de' ? { text_de: v } : { text_cz: v })} multiline />
      <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontWeight: '700', fontSize: 15, flex: 1 }}>{t.publish}</Text>
        <Switch value={d.published} onValueChange={(v) => up({ published: v })} trackColor={{ true: C.purple2, false: '#DDD6DD' }} thumbColor="#fff" />
      </Card>
      <Btn title={t.save} onPress={save} disabled={busy} />
      {id ? <Btn kind="danger" title={t.delete} onPress={del} /> : null}
    </Screen>
  );
}

// ---------------- SITES ----------------
function Sites() {
  const { t, lang } = useLang();
  const nav = useNav();
  const sites = useLoad(async () => must(await supabase.from('sites').select('*').order('active', { ascending: false }).order('created_at', { ascending: false })) as Site[]);
  return (
    <Screen>
      <Btn title={'+ ' + t.newSite} onPress={() => nav.push('siteEdit', { onDone: sites.reload })} />
      {sites.loading ? <Loading /> : (sites.data ?? []).map((s) => (
        <Pressable key={s.id} onPress={() => nav.push('siteEdit', { id: s.id, onDone: sites.reload })}>
          <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center', opacity: s.active ? 1 : 0.55 }}>
            <StoredImage bucket="web" path={s.image_url} style={{ width: 72, height: 72, borderRadius: 12 }} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontWeight: '800', fontSize: 15 }}>{lang === 'de' ? s.name_de : s.name_cz}</Text>
              <Muted>{s.address}</Muted>
              <Trades trades={s.trades} />
            </View>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

function SiteEdit({ id, onDone }: { id?: string; onDone?: () => void }) {
  const { t } = useLang();
  const nav = useNav();
  const toast = useToast();
  const [s, setS] = useState<Partial<Site> | null>(id ? null : { name_de: '', name_cz: '', address: '', leader: '', trades: [], image_url: null, active: true });
  const [busy, setBusy] = useState(false);
  useLoad(async () => { if (id) setS(must(await supabase.from('sites').select('*').eq('id', id).single()) as Site); return null; }, [id]);
  const plans = useLoad(async () => (id ? (must(await supabase.from('plans').select('*').eq('site_id', id).order('created_at', { ascending: false })) as Plan[]) : []), [id]);
  if (!s) return <Loading />;
  const up = (p: Partial<Site>) => setS({ ...s, ...p });
  const setPhoto = async () => {
    try { const p = (await pickPhotos(false))[0]; if (!p) return; setBusy(true); up({ image_url: publicUrl('web', await uploadFile('web', 'sites', p.uri, p.mime, p.ext)) }); }
    catch { toast(t.error); } finally { setBusy(false); }
  };
  const save = async () => {
    if (!s.name_de && !s.name_cz) return toast(t.siteName + '?');
    setBusy(true);
    const row = { name_de: s.name_de || s.name_cz, name_cz: s.name_cz || s.name_de, address: s.address ?? '', leader: s.leader || null, trades: s.trades ?? [], image_url: s.image_url ?? null, active: s.active ?? true };
    const res = id ? await supabase.from('sites').update(row).eq('id', id) : await supabase.from('sites').insert(row);
    setBusy(false);
    if (res.error) return toast(t.error + ': ' + res.error.message);
    toast(t.saved); onDone?.(); nav.pop();
  };
  const addPlan = async () => {
    try {
      const f = await pickPdf(); if (!f || !id) return;
      setBusy(true);
      const path = await uploadFile('plans', id, f.uri, 'application/pdf', 'pdf');
      const { error } = await supabase.from('plans').insert({ site_id: id, name: f.name ?? 'plan.pdf', path, size_bytes: f.size ?? null });
      if (error) throw error;
      toast(t.saved); plans.reload();
    } catch (e: any) { toast(t.error + ': ' + (e?.message ?? '')); } finally { setBusy(false); }
  };
  const delPlan = (p: Plan) => Alert.alert(t.delete, p.name, [
    { text: t.cancel, style: 'cancel' },
    { text: t.delete, style: 'destructive', onPress: async () => { await supabase.storage.from('plans').remove([p.path]); await supabase.from('plans').delete().eq('id', p.id); plans.reload(); } },
  ]);
  return (
    <Screen>
      <Pressable onPress={setPhoto} disabled={busy}>
        {s.image_url ? <StoredImage bucket="web" path={s.image_url} style={{ width: '100%', height: 150, borderRadius: 18 }} /> : (
          <View style={{ height: 120, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', borderColor: C.purple2, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}><Text style={{ color: C.purple, fontWeight: '800' }}>+ {t.addPhoto}</Text></View>
        )}
      </Pressable>
      <Field label={t.siteName + ' (DE)'} value={s.name_de ?? ''} onChange={(v) => up({ name_de: v })} />
      <Field label={t.siteName + ' (CZ)'} value={s.name_cz ?? ''} onChange={(v) => up({ name_cz: v })} />
      <Field label={t.address} value={s.address ?? ''} onChange={(v) => up({ address: v })} />
      <Field label={t.leader} value={s.leader ?? ''} onChange={(v) => up({ leader: v })} />
      <Text style={{ fontSize: 13, fontWeight: '700' }}>{t.trades}</Text>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {TRADES.map((k) => <Chip key={k} label={t[k]} active={(s.trades ?? []).includes(k)} onPress={() => up({ trades: (s.trades ?? []).includes(k) ? (s.trades ?? []).filter((x) => x !== k) : (s.trades ?? []).concat([k]) })} />)}
      </View>
      <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontWeight: '700', fontSize: 15 }}>{t.activeSite}</Text>
        <Switch value={s.active ?? true} onValueChange={(v) => up({ active: v })} trackColor={{ true: C.purple2, false: '#DDD6DD' }} thumbColor="#fff" />
      </Card>
      <Btn title={t.save} onPress={save} disabled={busy} />
      {id ? (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <H2>{t.plans}</H2>
            <Btn small kind="yellow" title={'+ ' + t.uploadPdf} onPress={addPlan} disabled={busy} />
          </View>
          {(plans.data ?? []).map((p) => (
            <Card key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 }}>
              <View style={{ width: 36, height: 42, borderRadius: 7, backgroundColor: C.pink, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.purple, fontWeight: '800', fontSize: 10 }}>PDF</Text></View>
              <View style={{ flex: 1 }}><Text style={{ fontWeight: '700' }}>{p.name}</Text><Muted>{fmtShort(p.created_at.slice(0, 10))}</Muted></View>
              <Pressable accessibilityLabel={t.delete} onPress={() => delPlan(p)} style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" color={C.danger} size={18} /></Pressable>
            </Card>
          ))}
          {!plans.loading && !plans.data?.length ? <Empty text={t.noData} /> : null}
        </>
      ) : null}
    </Screen>
  );
}

// ---------------- WEEKLY ATTENDANCE ----------------
function People() {
  const { t, lang } = useLang();
  const nav = useNav();
  const toast = useToast();
  const [off, setOff] = useState(0);
  const mon = addDays(mondayOf(today()), off * 7);
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(mon, i));
  const data = useLoad(async () => {
    const [people, att, sites] = await Promise.all([
      supabase.from('profiles').select('*').order('full_name'),
      supabase.from('attendance').select('*').gte('work_date', days[0]).lte('work_date', days[6]),
      supabase.from('sites').select('id, name_de, name_cz'),
    ]);
    return { people: must(people) as Profile[], att: must(att) as Attendance[], sites: must(sites) as Site[] };
  }, [mon]);
  const kw = isoWeek(mon);
  const siteLabel = (id: string | null) => { const s = data.data?.sites.find((x) => x.id === id); return s ? (lang === 'de' ? s.name_de : s.name_cz) : ''; };
  const workers = (data.data?.people ?? []).filter((p) => p.active && (p.role === 'worker' || (data.data?.att ?? []).some((a) => a.user_id === p.id)));
  const rowsOf = (uid: string) => (data.data?.att ?? []).filter((a) => a.user_id === uid);
  const sumOf = (uid: string) => rowsOf(uid).reduce((a, r) => a + Number(r.hours || 0), 0);
  const team = workers.reduce((a, p) => a + sumOf(p.id), 0);

  const exportXlsx = async (only?: Profile) => {
    try {
      const list = only ? [only] : workers;
      const wb = XLSX.utils.book_new();
      const head = [t.name, ...days.map((d) => `${t.dows[dowIndex(d)]} ${fmtShort(d)}`), t.weekSum];
      const summary: (string | number)[][] = [head];
      for (const p of list) {
        const r = rowsOf(p.id);
        summary.push([p.full_name, ...days.map((d) => { const x = r.find((y) => y.work_date === d); return x ? Number(x.hours) : ''; }), sumOf(p.id)]);
      }
      if (!only) summary.push([t.teamSum, ...days.map((d) => (data.data?.att ?? []).filter((a) => a.work_date === d && list.some((p) => p.id === a.user_id)).reduce((a, x) => a + Number(x.hours), 0)), team]);
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), (lang === 'de' ? 'Übersicht' : 'Přehled'));
      for (const p of list) {
        const rows: (string | number)[][] = [[t.date, t.site, t.from, t.to, t.pause + ' (min)', t.hours, t.fixed, t.correctedBy]];
        for (const r of rowsOf(p.id).sort((a, b) => a.work_date.localeCompare(b.work_date))) {
          rows.push([fmtDate(r.work_date), siteLabel(r.site_id), hhmm(r.start_time), hhmm(r.end_time), r.break_min, Number(r.hours), r.corrected ? '✔' : '',
            r.original ? `${hhmm(r.original.start_time)}–${hhmm(r.original.end_time)} (−${r.original.break_min})` : '']);
        }
        rows.push(['', '', '', '', t.weekSum, sumOf(p.id)]);
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), p.full_name.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || p.id.slice(0, 8));
      }
      const b64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
      const name = `Dochazka_KW${kw}_${mon}${only ? '_' + only.full_name.replace(/\s+/g, '_') : ''}.xlsx`;
      await shareBase64(name, b64, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    } catch (e: any) { toast(t.error + ': ' + (e?.message ?? '')); }
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 16, padding: 8 }}>
        <Pressable onPress={() => setOff(off - 1)} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="back" /></Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ fontWeight: '800', fontSize: 16 }}>{t.week} {kw}</Text>
          <Muted>{fmtShort(days[0])} – {fmtDate(days[6])}</Muted>
        </View>
        <Pressable disabled={off >= 0} onPress={() => setOff(off + 1)} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center', opacity: off >= 0 ? 0.35 : 1 }}><Icon name="next" /></Pressable>
      </View>
      <View style={{ backgroundColor: C.navy, borderRadius: 16, padding: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View><Text style={{ color: '#C9C6D6', fontWeight: '700', fontSize: 13 }}>{t.teamSum}</Text><Text style={{ color: '#fff', fontWeight: '800', fontSize: 28 }}>{fmtH(team)}</Text></View>
          <Text style={{ fontSize: 12, fontWeight: '800', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden', backgroundColor: off < 0 ? '#E3F6EA' : 'rgba(255,255,255,0.12)', color: off < 0 ? '#1E7A43' : '#fff' }}>{off < 0 ? t.closed : t.running}</Text>
        </View>
        <Btn kind="yellow" icon="download" title={t.exportAll} onPress={() => exportXlsx()} />
        <Text style={{ color: '#C9C6D6', fontSize: 12, lineHeight: 18 }}>{t.exportNote}</Text>
      </View>
      {data.loading ? <Loading /> : workers.map((p) => {
        const r = rowsOf(p.id);
        return (
          <Card key={p.id} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Pressable onPress={() => nav.push('person', { id: p.id, onDone: data.reload })} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.pink, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: C.purple, fontWeight: '800' }}>{p.full_name.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase()}</Text>
              </Pressable>
              <Pressable onPress={() => nav.push('person', { id: p.id, onDone: data.reload })} style={{ flex: 1 }}>
                <Text style={{ fontWeight: '800', fontSize: 15 }}>{p.full_name}</Text>
                <Muted>{p.role === 'admin' ? t.admin : t.worker}</Muted>
              </Pressable>
              <Text style={{ fontWeight: '800', fontSize: 18 }}>{fmtH(sumOf(p.id))}</Text>
              <Pressable accessibilityLabel={t.exportOne} onPress={() => exportXlsx(p)} style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="download" color={C.purple} size={18} width={2.4} /></Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {days.slice(0, 6).map((d) => {
                const x = r.find((y) => y.work_date === d);
                return (
                  <View key={d} style={{ flex: 1, alignItems: 'center', borderRadius: 9, paddingVertical: 6, backgroundColor: x?.corrected ? C.warn : x ? C.bg : '#fff', borderWidth: x?.corrected ? 2 : x ? 0 : 1.5, borderColor: x?.corrected ? C.yellow : '#DDD6DD', borderStyle: x ? 'solid' : 'dashed' }}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: C.muted }}>{t.dows[dowIndex(d)]}</Text>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: x ? C.text : '#9A9CAD' }}>{x ? String(Math.round(Number(x.hours) * 100) / 100).replace('.', ',') : '–'}</Text>
                  </View>
                );
              })}
            </View>
            {r.filter((x) => x.corrected && x.original).map((x) => (
              <Text key={x.id} style={{ fontSize: 12, fontWeight: '700', color: C.warnText, backgroundColor: C.warn, borderRadius: 8, padding: 8, overflow: 'hidden' }}>
                {t.correctedBy}: {t.dows[dowIndex(x.work_date)]} {hhmm(x.original!.start_time)}–{hhmm(x.original!.end_time)} → {hhmm(x.start_time)}–{hhmm(x.end_time)}
              </Text>
            ))}
          </Card>
        );
      })}
      <Btn kind="dark" icon="people" title={t.accounts} onPress={() => nav.push('accounts')} />
    </Screen>
  );
}

function Person({ id, onDone }: { id: string; onDone?: () => void }) {
  const { t } = useLang();
  const nav = useNav();
  const toast = useToast();
  const { session } = useAuth();
  const [p, setP] = useState<Profile | null>(null);
  const [newPw, setNewPw] = useState('');
  useLoad(async () => { setP(must(await supabase.from('profiles').select('*').eq('id', id).single()) as Profile); return null; }, [id]);
  const setPassword = async () => {
    const { error } = await supabase.rpc('admin_set_password', { p_user: id, p_password: newPw });
    if (error) return toast(t.error + ': ' + error.message);
    Share.share({ message: `GHZ Bau\n${t.email}: ${p?.email ?? ''}\n${t.password}: ${newPw}` });
    setNewPw('');
  };
  if (!p) return <Loading />;
  const save = async () => {
    const { error } = await supabase.from('profiles').update({ full_name: p.full_name, role: p.role, active: p.active }).eq('id', id);
    if (error) return toast(t.error + ': ' + error.message);
    toast(t.saved); onDone?.(); nav.pop();
  };
  return (
    <Screen>
      <Muted>{p.email}</Muted>
      <Field label={t.name} value={p.full_name} onChange={(v) => setP({ ...p, full_name: v })} />
      <Text style={{ fontSize: 13, fontWeight: '700' }}>{t.role}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label={t.worker} active={p.role === 'worker'} onPress={() => setP({ ...p, role: 'worker' })} />
        <Chip label={t.admin} active={p.role === 'admin'} onPress={() => id !== session?.user.id && setP({ ...p, role: 'admin' })} />
      </View>
      <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontWeight: '700' }}>Aktiv / Aktivní</Text>
        <Switch value={p.active} onValueChange={(v) => setP({ ...p, active: v })} trackColor={{ true: C.purple2, false: '#DDD6DD' }} thumbColor="#fff" />
      </Card>
      <Btn title={t.save} onPress={save} />
    </Screen>
  );
}


// ---------------- ACCOUNTS ----------------
function genPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 10; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function Accounts() {
  const { t } = useLang();
  const nav = useNav();
  const list = useLoad(async () => must(await supabase.from('profiles').select('*').order('role').order('full_name')) as Profile[]);
  return (
    <Screen>
      <Btn title={'+ ' + t.newAccount} onPress={() => nav.push('accountNew', { onDone: list.reload })} />
      {list.loading ? <Loading /> : (list.data ?? []).map((p) => (
        <Pressable key={p.id} onPress={() => nav.push('person', { id: p.id, onDone: list.reload })}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: p.active ? 1 : 0.55 }}>
            <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: p.role === 'admin' ? C.navy : C.pink, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: p.role === 'admin' ? C.yellow : C.purple, fontWeight: '800' }}>{(p.full_name || p.email || '?').split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '800', fontSize: 15 }}>{p.full_name || '—'}</Text>
              <Muted>{p.email}</Muted>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden', backgroundColor: p.role === 'admin' ? C.navy : C.soft, color: p.role === 'admin' ? '#fff' : C.text }}>{p.role === 'admin' ? t.admin : t.worker}</Text>
              {!p.active ? <Muted>{t.inactive}</Muted> : null}
            </View>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

function AccountNew({ onDone }: { onDone?: () => void }) {
  const { t } = useLang();
  const nav = useNav();
  const toast = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState(genPassword());
  const [role, setRole] = useState<'worker' | 'admin'>('worker');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ email: string; pw: string } | null>(null);
  const create = async () => {
    setBusy(true);
    const { error } = await supabase.rpc('admin_create_user', { p_email: email.trim(), p_password: pw, p_name: name.trim(), p_role: role });
    setBusy(false);
    if (error) return toast(t.error + ': ' + error.message);
    onDone?.();
    setDone({ email: email.trim().toLowerCase(), pw });
  };
  const share = () => Share.share({ message: `GHZ Bau\n${t.email}: ${done!.email}\n${t.password}: ${done!.pw}` });
  if (done) return (
    <Screen>
      <Card style={{ gap: 12, padding: 18 }}>
        <H2>{t.accountCreated}</H2>
        <Text selectable style={{ fontSize: 16 }}>{t.email}: <Text style={{ fontWeight: '800' }}>{done.email}</Text></Text>
        <Text selectable style={{ fontSize: 16 }}>{t.password}: <Text style={{ fontWeight: '800' }}>{done.pw}</Text></Text>
        <Muted>{t.passHint}</Muted>
        <Btn kind="yellow" title={t.sendLogin} onPress={share} />
        <Btn kind="soft" title={t.back} onPress={nav.pop} />
      </Card>
    </Screen>
  );
  return (
    <Screen>
      <Field label={t.name} value={name} onChange={setName} />
      <Field label={t.email} value={email} onChange={setEmail} keyboard="email-address" />
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
        <Field label={t.password} value={pw} onChange={setPw} />
        <Btn small kind="soft" title={t.generate} onPress={() => setPw(genPassword())} style={{ minHeight: 46 }} />
      </View>
      <Text style={{ fontSize: 13, fontWeight: '700' }}>{t.role}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label={t.worker} active={role === 'worker'} onPress={() => setRole('worker')} />
        <Chip label={t.admin} active={role === 'admin'} onPress={() => setRole('admin')} />
      </View>
      {role === 'admin' ? <Text style={{ backgroundColor: C.warn, borderRadius: 10, padding: 10, fontSize: 13, overflow: 'hidden' }}>{t.adminWarn}</Text> : null}
      <Btn title={t.createAccount} onPress={create} disabled={busy || !email.trim() || pw.length < 6} />
    </Screen>
  );
}

// ---------------- MESSAGES ----------------
function Messages() {
  const { t } = useLang();
  const toast = useToast();
  const { session } = useAuth();
  const msgs = useLoad(async () => must(await supabase.from('messages').select('*').order('created_at', { ascending: false }).limit(50)) as Message[]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [imp, setImp] = useState(false);
  const send = async () => {
    if (!title.trim()) return toast(t.title + '?');
    const { error } = await supabase.from('messages').insert({ title: title.trim(), body: body.trim() || null, important: imp, author: session!.user.id });
    if (error) return toast(t.error + ': ' + error.message);
    setTitle(''); setBody(''); setImp(false); toast(t.sent); msgs.reload();
  };
  const del = (m: Message) => Alert.alert(t.delete, m.title, [{ text: t.cancel, style: 'cancel' }, { text: t.delete, style: 'destructive', onPress: async () => { await supabase.from('messages').delete().eq('id', m.id); msgs.reload(); } }]);
  return (
    <Screen>
      <Card style={{ gap: 12, padding: 16 }}>
        <H2>{t.newMsg}</H2>
        <Field label={t.title} value={title} onChange={setTitle} />
        <Field label={t.text} value={body} onChange={setBody} multiline />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ fontWeight: '700' }}>{t.markImportant}</Text>
          <Switch value={imp} onValueChange={setImp} trackColor={{ true: C.purple2, false: '#DDD6DD' }} thumbColor="#fff" />
        </View>
        <Btn title={t.send} onPress={send} />
      </Card>
      {(msgs.data ?? []).map((m) => (
        <Pressable key={m.id} onLongPress={() => del(m)}>
          <Card style={m.important ? { borderLeftWidth: 4, borderLeftColor: C.yellow } : undefined}>
            <Muted>{fmtDate(m.created_at.slice(0, 10))}</Muted>
            <Text style={{ fontWeight: '800', fontSize: 16 }}>{m.title}</Text>
            {m.body ? <Text style={{ color: '#3A3C52', lineHeight: 21 }}>{m.body}</Text> : null}
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

// ---------------- INQUIRIES (z webu) ----------------
type Inquiry = { id: string; created_at: string; kind: 'kontakt' | 'projekt' | 'job'; name: string | null; email: string | null; phone: string | null; message: string | null; data: Record<string, string>; done: boolean };
function Inquiries() {
  const { t } = useLang();
  const [mode, setMode] = useState<'open' | 'done'>('open');
  const list = useLoad(async () => must(await supabase.from('inquiries').select('*').order('created_at', { ascending: false }).limit(200)) as Inquiry[]);
  const [openId, setOpenId] = useState<string | null>(null);
  const KIND: Record<string, string> = { kontakt: t.inqContact, projekt: t.inqProject, job: t.inqJob };
  const toggle = async (q: Inquiry) => { await supabase.from('inquiries').update({ done: !q.done }).eq('id', q.id); list.reload(); };
  const del = (q: Inquiry) => Alert.alert(t.delete, q.name ?? '', [{ text: t.cancel, style: 'cancel' }, { text: t.delete, style: 'destructive', onPress: async () => { await supabase.from('inquiries').delete().eq('id', q.id); list.reload(); } }]);
  if (list.loading && !list.data) return <Loading />;
  const rows = (list.data ?? []).filter((q) => (mode === 'done' ? q.done : !q.done));
  const skip = new Set(['name', 'email', 'phone', 'message', 'msg', 'tel', 'bot-field']);
  return (
    <Screen>
      <Seg value={mode} onChange={(v) => setMode(v as any)} items={[{ key: 'open', label: t.inqOpen }, { key: 'done', label: t.inqDone }]} />
      {rows.length === 0 ? <Empty text={t.inqEmpty} /> : null}
      {rows.map((q) => {
        const open = openId === q.id;
        const extra = Object.entries(q.data ?? {}).filter(([k, v]) => !skip.has(k) && v);
        return (
          <Pressable key={q.id} onPress={() => setOpenId(open ? null : q.id)} onLongPress={() => del(q)}>
            <Card style={{ gap: 6, borderLeftWidth: 4, borderLeftColor: q.kind === 'job' ? C.yellow : q.kind === 'projekt' ? C.purple : C.navy }}>
              <Muted>{fmtDate(q.created_at.slice(0, 10))} · {KIND[q.kind]}</Muted>
              <Text style={{ fontWeight: '800', fontSize: 16 }}>{q.name || q.email || '—'}</Text>
              {q.message ? <Text numberOfLines={open ? undefined : 2} style={{ color: '#3A3C52', lineHeight: 21 }}>{q.message}</Text> : null}
              {open ? (
                <View style={{ gap: 6, marginTop: 4 }}>
                  {extra.map(([k, v]) => <Text key={k} style={{ fontSize: 14 }}><Text style={{ fontWeight: '700' }}>{k}: </Text>{String(v)}</Text>)}
                  {q.email ? <Btn small kind="primary" title={'✉ ' + q.email} onPress={() => Linking.openURL('mailto:' + q.email)} /> : null}
                  {q.phone ? <Btn small kind="dark" title={'☎ ' + q.phone} onPress={() => Linking.openURL('tel:' + q.phone!.replace(/\s/g, ''))} /> : null}
                  <Btn small kind="yellow" title={q.done ? t.inqReopen : t.inqMarkDone} onPress={() => toggle(q)} />
                </View>
              ) : null}
            </Card>
          </Pressable>
        );
      })}
    </Screen>
  );
}

export function AdminApp() {
  const { t } = useLang();
  const tabs: TabDef[] = useMemo(() => [
    { key: 'dash', label: t.tabDash, icon: 'dash', title: t.tabDash },
    { key: 'web', label: t.tabWeb, icon: 'web', title: t.tabWeb },
    { key: 'sites', label: t.tabSites, icon: 'sites', title: t.tabSites },
    { key: 'people', label: t.tabPeople, icon: 'people', title: t.tabPeople },
    { key: 'msgs', label: t.tabMsgs, icon: 'news', title: t.tabMsgs },
  ], [t]);
  const screens: Record<string, ScreenDef> = {
    dash: { title: () => t.tabDash, render: () => <Dash /> },
    web: { title: () => t.tabWeb, render: () => <Web /> },
    sites: { title: () => t.tabSites, render: () => <Sites /> },
    people: { title: () => t.tabPeople, render: () => <People /> },
    msgs: { title: () => t.tabMsgs, render: () => <Messages /> },
    webEdit: { title: (p) => (p.kind === 'project' ? (p.id ? t.projects : t.addProject) : p.id ? t.posts : t.addPost), render: (p) => <WebEdit kind={p.kind} id={p.id} onDone={p.onDone} /> },
    siteEdit: { title: (p) => (p?.id ? t.tabSites : t.newSite), render: (p) => <SiteEdit id={p?.id} onDone={p?.onDone} /> },
    person: { title: () => t.people, render: (p) => <Person id={p.id} onDone={p.onDone} /> },
    accounts: { title: () => t.accounts, render: () => <Accounts /> },
    inquiries: { title: () => t.inquiries, render: () => <Inquiries /> },
    accountNew: { title: () => t.newAccount, render: (p) => <AccountNew onDone={p?.onDone} /> },
  };
  return <Shell tabs={tabs} screens={screens} dark />;
}
