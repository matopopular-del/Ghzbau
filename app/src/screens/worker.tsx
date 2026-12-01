import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { Btn, C, Card, Chip, Empty, Field, H2, Icon, Loading, Muted, Screen, Seg, StoredImage, Trades, useToast } from '../components/ui';
import { ScreenDef, Shell, TabDef, useNav } from '../components/shell';
import { useAuth } from '../lib/auth';
import { openStored, Picked, pickPhotos } from '../lib/files';
import { useLang } from '../lib/i18n';
import { Attendance, DiaryEntry, Message, Plan, Site, supabase, Trade, uploadFile } from '../lib/supabase';
import { addDays, calcHours, dowIndex, fmtDate, fmtH, fmtShort, hhmm, isoWeek, mondayOf, toMin, today } from '../lib/time';
import { must, useLoad } from '../lib/useLoad';

const siteName = (s: Site | undefined, lang: string) => (s ? (lang === 'de' ? s.name_de : s.name_cz) : '');
const useSites = () => useLoad(async () => must(await supabase.from('sites').select('*').eq('active', true).order('created_at', { ascending: false })) as Site[]);

// ---------------- HOME ----------------
function Home() {
  const { t, lang } = useLang();
  const { profile, session } = useAuth();
  const nav = useNav();
  const sites = useSites();
  const todayRow = useLoad(async () => must(await supabase.from('attendance').select('id').eq('user_id', session!.user.id).eq('work_date', today())) as any[]);
  const msgs = useLoad(async () => must(await supabase.from('messages').select('*').order('created_at', { ascending: false }).limit(3)) as Message[]);
  const logged = !!todayRow.data?.length;
  return (
    <Screen>
      <View style={{ backgroundColor: C.navy, borderRadius: 20, padding: 20, gap: 12 }}>
        <Text style={{ color: '#C9C6D6', fontWeight: '600' }}>{fmtDate(today())}</Text>
        <Text style={{ color: '#fff', fontSize: 24, fontWeight: '800' }}>{t.hello}{profile?.full_name ? ', ' + profile.full_name.split(' ')[0] : ''}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: 12 }}>
          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: logged ? '#4ADE80' : C.yellow }} />
          <Text style={{ color: '#fff', fontWeight: '700', flex: 1 }}>{logged ? t.todayYes : t.todayNot}</Text>
        </View>
        <Btn kind="yellow" title={logged ? t.showTime : t.enterTime} onPress={() => nav.setTab('time')} />
      </View>
      <H2>{t.mySites}</H2>
      {sites.loading ? <Loading /> : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
          {(sites.data ?? []).map((s) => (
            <Pressable key={s.id} onPress={() => nav.push('site', { id: s.id })} style={{ width: 220, backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden' }}>
              <StoredImage bucket="web" path={s.image_url} style={{ width: '100%', height: 100 }} />
              <View style={{ padding: 12, gap: 3 }}>
                <Text style={{ fontWeight: '800', fontSize: 15 }} numberOfLines={2}>{siteName(s, lang)}</Text>
                <Muted>{s.address}</Muted>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <H2>{t.newsTitle}</H2>
      {(msgs.data ?? []).map((m) => <MessageCard key={m.id} m={m} />)}
      {!msgs.loading && !msgs.data?.length ? <Empty text={t.noData} /> : null}
    </Screen>
  );
}

function MessageCard({ m }: { m: Message }) {
  const { t } = useLang();
  return (
    <Card style={m.important ? { borderLeftWidth: 4, borderLeftColor: C.yellow } : undefined}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        {m.important ? <Text style={{ backgroundColor: C.yellow, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, fontSize: 12, fontWeight: '800', overflow: 'hidden' }}>{t.important}</Text> : null}
        <Muted>{fmtDate(m.created_at.slice(0, 10))}</Muted>
      </View>
      <Text style={{ fontSize: 16, fontWeight: '800' }}>{m.title}</Text>
      {m.body ? <Text style={{ fontSize: 15, lineHeight: 22, color: '#3A3C52' }}>{m.body}</Text> : null}
    </Card>
  );
}

// ---------------- SITES ----------------
function Sites() {
  const { t, lang } = useLang();
  const nav = useNav();
  const sites = useSites();
  const [filter, setFilter] = useState<'all' | Trade>('all');
  const list = (sites.data ?? []).filter((s) => filter === 'all' || s.trades.includes(filter));
  return (
    <Screen>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {(['all', 'vent', 'heat', 'san'] as const).map((k) => <Chip key={k} label={k === 'all' ? t.all : t[k]} active={filter === k} onPress={() => setFilter(k)} />)}
      </ScrollView>
      {sites.loading ? <Loading /> : list.map((s) => (
        <Pressable key={s.id} onPress={() => nav.push('site', { id: s.id })} style={{ backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden' }}>
          <StoredImage bucket="web" path={s.image_url} style={{ width: '100%', height: 130 }} />
          <View style={{ padding: 14, gap: 8 }}>
            <Text style={{ fontSize: 17, fontWeight: '800' }}>{siteName(s, lang)}</Text>
            <Muted style={{ fontSize: 14 }}>{s.address}</Muted>
            <Trades trades={s.trades} />
          </View>
        </Pressable>
      ))}
      {!sites.loading && !list.length ? <Empty text={t.noData} /> : null}
    </Screen>
  );
}

function SiteDetail({ id }: { id: string }) {
  const { t, lang } = useLang();
  const nav = useNav();
  const toast = useToast();
  const [tab, setTab] = useState('plans');
  const site = useLoad(async () => must(await supabase.from('sites').select('*').eq('id', id).single()) as Site, [id]);
  const plans = useLoad(async () => must(await supabase.from('plans').select('*').eq('site_id', id).order('created_at', { ascending: false })) as Plan[], [id]);
  const entries = useLoad(async () => must(await supabase.from('diary_entries').select('*').eq('site_id', id).order('entry_date', { ascending: false }).limit(50)) as DiaryEntry[], [id]);
  if (site.loading || !site.data) return <Loading />;
  const s = site.data;
  return (
    <Screen>
      <StoredImage bucket="web" path={s.image_url} style={{ width: '100%', height: 170, borderRadius: 18 }} />
      <Trades trades={s.trades} />
      <Text style={{ fontSize: 22, fontWeight: '800' }}>{siteName(s, lang)}</Text>
      <Pressable onPress={() => Linking.openURL('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.address))} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 36 }}>
        <Icon name="pin" size={16} color={C.purple} />
        <Text style={{ color: C.purple, fontWeight: '700' }}>{s.address} · {t.navigate}</Text>
      </Pressable>
      {s.leader ? <Text style={{ color: '#3A3C52' }}>{t.leader}: <Text style={{ fontWeight: '800' }}>{s.leader}</Text></Text> : null}
      <Seg items={[{ key: 'plans', label: t.plans }, { key: 'diary', label: t.diary }]} value={tab} onChange={setTab} />
      {tab === 'plans' ? (
        plans.loading ? <Loading /> : (plans.data ?? []).length ? (plans.data ?? []).map((p) => (
          <Card key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 42, height: 48, borderRadius: 8, backgroundColor: C.pink, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.purple, fontWeight: '800', fontSize: 11 }}>PDF</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', fontSize: 15 }}>{p.name}</Text>
              <Muted>{p.size_bytes ? (p.size_bytes / 1048576).toFixed(1).replace('.', ',') + ' MB · ' : ''}{fmtShort(p.created_at.slice(0, 10))}</Muted>
            </View>
            <Pressable accessibilityLabel={t.open} onPress={() => openStored('plans', p.path, p.name, 'application/pdf').catch(() => toast(t.error))}
              style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.purple, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="download" color="#fff" size={20} width={2.4} />
            </Pressable>
          </Card>
        )) : <Empty text={t.noData} />
      ) : (
        <>
          <Btn kind="soft" title={'+ ' + t.newEntry} onPress={() => nav.push('diaryNew', { siteId: id })} />
          {(entries.data ?? []).map((e) => <EntryCard key={e.id} e={e} />)}
          {!entries.loading && !entries.data?.length ? <Empty text={t.noData} /> : null}
        </>
      )}
    </Screen>
  );
}

function EntryCard({ e, siteLabel }: { e: DiaryEntry; siteLabel?: string }) {
  const { t } = useLang();
  return (
    <Card style={e.problems ? { borderLeftWidth: 4, borderLeftColor: C.yellow } : undefined}>
      <Muted>{fmtDate(e.entry_date)}{siteLabel ? ' · ' + siteLabel : ''}</Muted>
      {e.photos.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {e.photos.map((p) => <StoredImage key={p} bucket="diary" path={p} style={{ width: '31.5%', aspectRatio: 1, borderRadius: 10 }} />)}
        </View>
      ) : null}
      {e.note ? <Text style={{ fontSize: 15, lineHeight: 22 }}>{e.note}</Text> : null}
      {e.problems ? <Text style={{ backgroundColor: C.warn, borderRadius: 10, padding: 10, fontSize: 14, overflow: 'hidden' }}><Text style={{ fontWeight: '800' }}>{t.problem}: </Text>{e.problems}</Text> : null}
    </Card>
  );
}

// ---------------- TIME (týdenní docházka) ----------------
function Time() {
  const { t, lang } = useLang();
  const { session } = useAuth();
  const toast = useToast();
  const uid = session!.user.id;
  const sites = useSites();
  const [weekOffset, setWeekOffset] = useState(0);
  const mon = addDays(mondayOf(today()), weekOffset * 7);
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(mon, i));
  const rows = useLoad(async () => must(await supabase.from('attendance').select('*').eq('user_id', uid).gte('work_date', days[0]).lte('work_date', days[6])) as Attendance[], [mon]);
  const [date, setDate] = useState(today());
  const [siteId, setSiteId] = useState<string | null>(null);
  const [from, setFrom] = useState('07:00');
  const [to, setTo] = useState('15:30');
  const [brk, setBrk] = useState(30);
  const [fixing, setFixing] = useState(false);
  const [busy, setBusy] = useState(false);
  const hours = calcHours(from, to, brk);
  const total = (rows.data ?? []).reduce((a, r) => a + Number(r.hours || 0), 0);

  const startFix = (r: Attendance) => { setFixing(true); setDate(r.work_date); setSiteId(r.site_id); setFrom(hhmm(r.start_time)); setTo(hhmm(r.end_time)); setBrk(r.break_min); };
  const save = async () => {
    if (toMin(from) == null || toMin(to) == null) return toast(t.badTime);
    if (!siteId) return toast(t.pickSite);
    setBusy(true);
    try {
      const { data: ex } = await supabase.from('attendance').select('*').eq('user_id', uid).eq('work_date', date).maybeSingle();
      const rec = { site_id: siteId, start_time: from, end_time: to, break_min: brk };
      if (ex) {
        if (date !== today()) { toast(t.pastLocked); return; }
        if (!fixing) { toast((ex as Attendance).corrected ? t.noMoreFix : t.already); return; }
        if ((ex as Attendance).corrected) { toast(t.noMoreFix); return; }
        const { error } = await supabase.from('attendance').update(rec).eq('id', (ex as Attendance).id);
        if (error) throw error;
        toast(t.fixSaved); setFixing(false);
      } else {
        const { error } = await supabase.from('attendance').insert({ ...rec, user_id: uid, work_date: date });
        if (error) throw error;
        toast(t.timeSaved);
      }
      rows.reload();
    } catch (e: any) { toast(t.error + (e?.message ? ': ' + e.message : '')); } finally { setBusy(false); }
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.navy, borderRadius: 16, padding: 8 }}>
        <Pressable accessibilityLabel="‹" onPress={() => setWeekOffset(weekOffset - 1)} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' }}><Icon name="back" color="#fff" /></Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>{t.week} {isoWeek(mon)}</Text>
          <Text style={{ color: '#C9C6D6', fontSize: 12, fontWeight: '600' }}>{fmtShort(days[0])} – {fmtDate(days[6])}</Text>
        </View>
        <Pressable accessibilityLabel="›" disabled={weekOffset >= 0} onPress={() => setWeekOffset(weekOffset + 1)} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', opacity: weekOffset >= 0 ? 0.3 : 1 }}><Icon name="next" color="#fff" /></Pressable>
      </View>
      {rows.loading ? <Loading /> : days.slice(0, 6).map((d) => {
        const r = (rows.data ?? []).find((x) => x.work_date === d);
        const isToday = d === today(); const future = d > today();
        const s = (sites.data ?? []).find((x) => x.id === r?.site_id);
        return (
          <Card key={d} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
            <View style={{ width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? C.purple : C.bg }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: isToday ? '#fff' : C.muted }}>{t.dows[dowIndex(d)]}</Text>
              <Text style={{ fontSize: 17, fontWeight: '800', color: isToday ? '#fff' : C.text }}>{+d.slice(8)}</Text>
            </View>
            {r ? (
              <>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontWeight: '700', fontSize: 15 }}>{siteName(s, lang) || '—'}</Text>
                  <Muted>{hhmm(r.start_time)}–{hhmm(r.end_time)} · −{r.break_min} min</Muted>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={{ fontWeight: '800', fontSize: 17 }}>{fmtH(Number(r.hours))}</Text>
                  {r.corrected ? <Text style={{ fontSize: 11, fontWeight: '800', backgroundColor: C.warn, color: C.warnText, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' }}>{t.fixed}</Text> : null}
                  {!r.corrected && isToday ? <Btn small kind="soft" title={t.fixToday} onPress={() => startFix(r)} /> : null}
                </View>
              </>
            ) : (
              <>
                <Text style={{ flex: 1, color: '#9A9CAD', fontWeight: '600' }}>{future ? '–' : t.notFilled}</Text>
                {!future ? <Btn small kind="soft" title={t.fill} onPress={() => { setFixing(false); setDate(d); }} /> : null}
              </>
            )}
          </Card>
        );
      })}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.yellow, borderRadius: 14, padding: 14 }}>
        <Text style={{ fontWeight: '800', fontSize: 15 }}>{t.weekSum}</Text>
        <Text style={{ fontWeight: '800', fontSize: 22 }}>{fmtH(total)}</Text>
      </View>
      <Muted>{t.weekNote}</Muted>

      <Card style={{ gap: 14, padding: 18, borderRadius: 20 }}>
        <H2>{fixing ? t.fixTitle + ' – ' + fmtDate(date) : t.enterDay}</H2>
        {fixing ? <Text style={{ backgroundColor: C.warn, borderRadius: 12, padding: 12, fontSize: 14, lineHeight: 20, overflow: 'hidden' }}>{t.fixWarn}</Text> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable disabled={fixing} onPress={() => setDate(addDays(date, -1))} style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="back" /></Pressable>
          <Text style={{ flex: 1, textAlign: 'center', fontWeight: '800', fontSize: 16 }}>{t.dows[dowIndex(date)]} {fmtDate(date)}</Text>
          <Pressable disabled={fixing || date >= today()} onPress={() => setDate(addDays(date, 1))} style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center', opacity: date >= today() ? 0.35 : 1 }}><Icon name="next" /></Pressable>
        </View>
        <Text style={{ fontSize: 13, fontWeight: '700' }}>{t.site}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(sites.data ?? []).map((s) => <Chip key={s.id} label={siteName(s, lang)} active={siteId === s.id} onPress={() => setSiteId(s.id)} />)}
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Field label={t.from} value={from} onChange={setFrom} keyboard="numbers-and-punctuation" placeholder="07:00" />
          <Field label={t.to} value={to} onChange={setTo} keyboard="numbers-and-punctuation" placeholder="15:30" />
        </View>
        <Text style={{ fontSize: 13, fontWeight: '700' }}>{t.pause}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[0, 30, 45, 60].map((m) => <Chip key={m} label={m + ' min'} active={brk === m} onPress={() => setBrk(m)} />)}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.bg, borderRadius: 14, padding: 14 }}>
          <Text style={{ fontWeight: '700', color: '#3A3C52' }}>{t.hours}</Text>
          <Text style={{ fontWeight: '800', fontSize: 28, color: C.purple }}>{fmtH(hours)}</Text>
        </View>
        <Btn title={t.save} onPress={save} disabled={busy} />
        {fixing ? <Btn kind="soft" title={t.cancel} onPress={() => { setFixing(false); setDate(today()); }} /> : null}
      </Card>
    </Screen>
  );
}

// ---------------- DIARY ----------------
function Diary() {
  const { t, lang } = useLang();
  const nav = useNav();
  const sites = useSites();
  const entries = useLoad(async () => must(await supabase.from('diary_entries').select('*').order('entry_date', { ascending: false }).order('created_at', { ascending: false }).limit(60)) as DiaryEntry[]);
  return (
    <Screen>
      <Btn title={'+ ' + t.newEntry} onPress={() => nav.push('diaryNew', {})} />
      {entries.loading ? <Loading /> : (entries.data ?? []).map((e) => <EntryCard key={e.id} e={e} siteLabel={siteName((sites.data ?? []).find((s) => s.id === e.site_id), lang)} />)}
      {!entries.loading && !entries.data?.length ? <Empty text={t.noData} /> : null}
    </Screen>
  );
}

function DiaryNew({ siteId: initialSite }: { siteId?: string }) {
  const { t, lang } = useLang();
  const { session } = useAuth();
  const nav = useNav();
  const toast = useToast();
  const sites = useSites();
  const [siteId, setSiteId] = useState<string | null>(initialSite ?? null);
  const [date, setDate] = useState(today());
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [note, setNote] = useState('');
  const [prob, setProb] = useState('');
  const [busy, setBusy] = useState(false);
  const add = async (camera: boolean) => { try { const p = await pickPhotos(camera); setPhotos((x) => x.concat(p)); } catch { toast(t.error); } };
  const save = async () => {
    if (!siteId) return toast(t.pickSite);
    setBusy(true); toast(photos.length ? t.uploading : t.loading);
    try {
      const paths: string[] = [];
      for (const p of photos) paths.push(await uploadFile('diary', siteId, p.uri, p.mime, p.ext));
      const { error } = await supabase.from('diary_entries').insert({ site_id: siteId, user_id: session!.user.id, entry_date: date, note: note.trim() || null, problems: prob.trim() || null, photos: paths });
      if (error) throw error;
      toast(t.entrySaved); nav.pop();
    } catch (e: any) { toast(t.error + (e?.message ? ': ' + e.message : '')); } finally { setBusy(false); }
  };
  return (
    <Screen>
      <Muted style={{ fontSize: 14, lineHeight: 20 }}>{t.diaryHint}</Muted>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable onPress={() => setDate(addDays(date, -1))} style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="back" /></Pressable>
        <Text style={{ flex: 1, textAlign: 'center', fontWeight: '800', fontSize: 16 }}>{fmtDate(date)}</Text>
        <Pressable disabled={date >= today()} onPress={() => setDate(addDays(date, 1))} style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center', opacity: date >= today() ? 0.35 : 1 }}><Icon name="next" /></Pressable>
      </View>
      <Text style={{ fontSize: 13, fontWeight: '700' }}>{t.site}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(sites.data ?? []).map((s) => <Chip key={s.id} label={siteName(s, lang)} active={siteId === s.id} onPress={() => setSiteId(s.id)} />)}
      </View>
      <Text style={{ fontSize: 13, fontWeight: '700' }}>{t.photos}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {photos.map((p, i) => (
          <View key={p.uri} style={{ width: '31.5%', aspectRatio: 1 }}>
            <StoredImage bucket="diary" path={p.uri} style={{ width: '100%', height: '100%', borderRadius: 12 }} />
            <Pressable accessibilityLabel={t.delete} onPress={() => setPhotos(photos.filter((_, j) => j !== i))} style={{ position: 'absolute', top: 4, right: 4, width: 30, height: 30, borderRadius: 8, backgroundColor: 'rgba(28,30,51,0.75)', alignItems: 'center', justifyContent: 'center' }}><Icon name="x" color="#fff" size={16} /></Pressable>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn kind="soft" icon="camera" title={t.camera} onPress={() => add(true)} style={{ flex: 1 }} />
        <Btn kind="soft" icon="plus" title={t.gallery} onPress={() => add(false)} style={{ flex: 1 }} />
      </View>
      <Field label={t.note} value={note} onChange={setNote} multiline />
      <Field label={t.problems} value={prob} onChange={setProb} multiline />
      <Btn title={t.saveEntry} onPress={save} disabled={busy} />
    </Screen>
  );
}

// ---------------- NEWS ----------------
function News() {
  const { t } = useLang();
  const msgs = useLoad(async () => must(await supabase.from('messages').select('*').order('created_at', { ascending: false }).limit(50)) as Message[]);
  return (
    <Screen>
      {msgs.loading ? <Loading /> : (msgs.data ?? []).map((m) => <MessageCard key={m.id} m={m} />)}
      {!msgs.loading && !msgs.data?.length ? <Empty text={t.noData} /> : null}
    </Screen>
  );
}

export function WorkerApp() {
  const { t } = useLang();
  const tabs: TabDef[] = useMemo(() => [
    { key: 'home', label: t.tabHome, icon: 'home', title: t.appName },
    { key: 'sites', label: t.tabSites, icon: 'sites', title: t.tabSites },
    { key: 'time', label: t.tabTime, icon: 'time', title: t.tabTime },
    { key: 'diary', label: t.tabDiary, icon: 'diary', title: t.diary },
    { key: 'news', label: t.tabNews, icon: 'news', title: t.newsTitle },
  ], [t]);
  const screens: Record<string, ScreenDef> = {
    home: { title: () => t.appName, render: () => <Home /> },
    sites: { title: () => t.tabSites, render: () => <Sites /> },
    time: { title: () => t.tabTime, render: () => <Time /> },
    diary: { title: () => t.diary, render: () => <Diary /> },
    news: { title: () => t.newsTitle, render: () => <News /> },
    site: { title: () => t.tabSites, render: (p) => <SiteDetail id={p.id} /> },
    diaryNew: { title: () => t.newEntry, render: (p) => <DiaryNew siteId={p?.siteId} /> },
  };
  return <Shell tabs={tabs} screens={screens} />;
}
