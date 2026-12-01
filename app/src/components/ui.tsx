import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardTypeOptions, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';
import { useLang } from '../lib/i18n';
import { signedUrl, Trade } from '../lib/supabase';

export const C = {
  purple: '#A1366E', purple2: '#B84580', yellow: '#FCB414', orange: '#FAA719', navy: '#1C1E33',
  bg: '#F7F4F7', card: '#FFFFFF', line: '#ECE6EC', text: '#1C1E33', muted: '#6A6C80', soft: '#F1EEF1', pink: '#FBE9F1', warn: '#FFF4D6', warnText: '#8A5A00', danger: '#C0392B', ok: '#22A55A',
};

export function Logo({ size = 34 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Polygon points="100,0 200,50 100,100" fill={C.purple2} />
      <Polygon points="100,100 200,50 200,150" fill={C.purple} />
      <Polygon points="0,50 100,100 0,150" fill={C.yellow} />
      <Polygon points="100,100 0,150 100,200" fill={C.orange} />
    </Svg>
  );
}

export const ICONS: Record<string, string> = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  sites: 'M3 21h18M5 21V8l7-4 7 4v13M9 21v-5h6v5',
  time: 'M12 7v5l3 2M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z',
  diary: 'M6 3h11a2 2 0 0 1 2 2v16l-4-2-4 2-4-2-3 2V5a2 2 0 0 1 2-2zM9 8h6M9 12h6',
  news: 'M4 5h16v11H8l-4 4zM8 9h8M8 12h5',
  dash: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  web: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18',
  people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M17 11a3 3 0 1 0 0-6M22 21v-1a5 5 0 0 0-4-4.9',
  back: 'M15 18l-6-6 6-6', next: 'M9 18l6-6-6-6', download: 'M12 4v12M6 11l6 6 6-6M5 20h14', edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  pin: 'M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z', camera: 'M4 8h3l2-3h6l2 3h3v11H4z', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
};

export function Icon({ name, size = 22, color = C.text, width = 2 }: { name: string; size?: number; color?: string; width?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      <Path d={ICONS[name]} />
      {name === 'camera' ? <Circle cx={12} cy={13} r={3.5} /> : null}
      {name === 'pin' ? <Circle cx={12} cy={10} r={2.5} /> : null}
    </Svg>
  );
}

export function Btn({ title, onPress, kind = 'primary', disabled, style, small, icon }: {
  title: string; onPress: () => void; kind?: 'primary' | 'yellow' | 'ghost' | 'danger' | 'soft' | 'dark'; disabled?: boolean; style?: StyleProp<ViewStyle>; small?: boolean; icon?: string;
}) {
  const bg = { primary: C.purple, yellow: C.yellow, ghost: 'transparent', danger: C.card, soft: C.soft, dark: C.navy }[kind];
  const fg = { primary: '#fff', yellow: C.navy, ghost: C.purple, danger: C.danger, soft: C.purple, dark: '#fff' }[kind];
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}
      style={({ pressed }) => [{ backgroundColor: bg, borderRadius: 12, minHeight: small ? 40 : 50, paddingHorizontal: small ? 12 : 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8,
        opacity: disabled ? 0.5 : pressed ? 0.85 : 1, borderWidth: kind === 'danger' ? 2 : 0, borderColor: C.danger }, style]}>
      {icon ? <Icon name={icon} size={18} color={fg} width={2.4} /> : null}
      <Text style={{ color: fg, fontWeight: '800', fontSize: small ? 13 : 16 }}>{title}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ backgroundColor: C.card, borderRadius: 16, padding: 14, gap: 8 }, style]}>{children}</View>;
}

export function H2({ children }: { children: React.ReactNode }) {
  return <Text style={{ fontSize: 18, fontWeight: '800', color: C.text }}>{children}</Text>;
}

export function Muted({ children, style }: { children: React.ReactNode; style?: any }) {
  return <Text style={[{ fontSize: 13, color: C.muted, fontWeight: '600' }, style]}>{children}</Text>;
}

export function Field({ label, value, onChange, placeholder, multiline, keyboard, secure }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean; keyboard?: KeyboardTypeOptions; secure?: boolean;
}) {
  return (
    <View style={{ gap: 5, flex: 1 }}>
      <Text style={{ fontSize: 13, fontWeight: '700', color: C.text }}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#9A9CAD" multiline={multiline}
        keyboardType={keyboard} secureTextEntry={secure} autoCapitalize={secure || keyboard === 'email-address' ? 'none' : 'sentences'}
        style={{ borderWidth: 1.5, borderColor: '#D9D2D9', borderRadius: 10, backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: C.text,
          minHeight: multiline ? 96 : 46, textAlignVertical: multiline ? 'top' : 'center' }} />
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}
      style={{ paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 999, borderWidth: 2, borderColor: active ? C.purple : '#DDD6DD', backgroundColor: active ? C.purple : '#fff' }}>
      <Text style={{ fontWeight: '700', fontSize: 14, color: active ? '#fff' : C.text }}>{label}</Text>
    </Pressable>
  );
}

export function Seg({ items, value, onChange }: { items: { key: string; label: string }[]; value: string; onChange: (k: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.line, borderRadius: 12, padding: 4, gap: 6 }}>
      {items.map((it) => (
        <Pressable key={it.key} onPress={() => onChange(it.key)} accessibilityRole="tab" accessibilityState={{ selected: value === it.key }}
          style={{ flex: 1, minHeight: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: value === it.key ? '#fff' : 'transparent' }}>
          <Text style={{ fontWeight: value === it.key ? '800' : '700', color: value === it.key ? C.text : C.muted, fontSize: 14 }}>{it.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const TRADE_STYLE: Record<Trade, { bg: string; fg: string; border?: string }> = {
  vent: { bg: '#fff', fg: C.purple, border: C.purple2 }, heat: { bg: C.yellow, fg: C.navy }, san: { bg: C.navy, fg: '#fff' },
};
export function Trades({ trades }: { trades: Trade[] }) {
  const { t } = useLang();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {trades.map((k) => (
        <View key={k} style={{ backgroundColor: TRADE_STYLE[k].bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, borderWidth: TRADE_STYLE[k].border ? 1.5 : 0, borderColor: TRADE_STYLE[k].border }}>
          <Text style={{ color: TRADE_STYLE[k].fg, fontSize: 12, fontWeight: '700' }}>{t[k]}</Text>
        </View>
      ))}
    </View>
  );
}

export function Loading() {
  return <View style={{ padding: 40, alignItems: 'center' }}><ActivityIndicator color={C.purple} size="large" /></View>;
}

export function Empty({ text }: { text: string }) {
  return <Text style={{ textAlign: 'center', color: C.muted, padding: 24, fontSize: 15 }}>{text}</Text>;
}

/** Fotka z privátního bucketu (podepsaná URL) nebo veřejná URL. */
export function StoredImage({ bucket, path, style }: { bucket: string; path: string | null; style: any }) {
  const direct = !!path && /^(https?|file|content):/.test(path);
  const [uri, setUri] = useState<string | null>(direct ? path : null);
  useEffect(() => {
    let alive = true;
    if (direct) setUri(path);
    else if (path) signedUrl(bucket, path).then((u) => alive && setUri(u));
    return () => { alive = false; };
  }, [bucket, path]);
  if (!uri) return <View style={[style, { backgroundColor: C.soft }]} />;
  return <Image source={{ uri }} style={style} resizeMode="cover" />;
}

export function Screen({ children, onRefresh }: { children: React.ReactNode; onRefresh?: () => void }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 14 }} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

// ---------- Toast ----------
const ToastCtx = createContext<(msg: string) => void>(() => {});
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (m: string) => { setMsg(m); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(''), 2600); };
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg ? (
        <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 16, right: 16, bottom: 96, backgroundColor: C.navy, borderRadius: 14, padding: 14, flexDirection: 'row', gap: 10, alignItems: 'center', elevation: 6 }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.yellow }} />
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15, flex: 1 }}>{msg}</Text>
        </View>
      ) : null}
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
