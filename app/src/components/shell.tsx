import React, { createContext, useContext, useEffect, useState } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';
import { useLang } from '../lib/i18n';
import { C, Icon, Logo } from './ui';

export type Route = { name: string; params?: any };
type Nav = { push: (name: string, params?: any) => void; pop: () => void; setTab: (k: string) => void; tab: string };
const NavCtx = createContext<Nav>({ push: () => {}, pop: () => {}, setTab: () => {}, tab: '' });
export const useNav = () => useContext(NavCtx);

export type TabDef = { key: string; label: string; icon: string; title: string };
export type ScreenDef = { title: (params: any) => string; render: (params: any) => React.ReactNode };

export function Shell({ tabs, screens, dark }: { tabs: TabDef[]; screens: Record<string, ScreenDef>; dark?: boolean }) {
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLang();
  const { signOut } = useAuth();
  const [tab, setTabState] = useState(tabs[0].key);
  const [stack, setStack] = useState<Route[]>([]);

  const nav: Nav = {
    tab,
    push: (name, params) => setStack((st) => st.concat([{ name, params }])),
    pop: () => setStack((st) => st.slice(0, -1)),
    setTab: (k) => { setStack([]); setTabState(k); },
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length) { nav.pop(); return true; }
      if (tab !== tabs[0].key) { nav.setTab(tabs[0].key); return true; }
      return false;
    });
    return () => sub.remove();
  });

  const top = stack[stack.length - 1];
  const tabDef = tabs.find((x) => x.key === tab)!;
  const title = top ? screens[top.name].title(top.params) : tabDef.title;
  const content = top ? screens[top.name].render(top.params) : screens[tab].render(undefined);
  const fg = dark ? '#fff' : C.text;

  return (
    <NavCtx.Provider value={nav}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ paddingTop: insets.top, backgroundColor: dark ? C.navy : '#fff', borderBottomWidth: dark ? 0 : 1, borderBottomColor: C.line }}>
          <View style={{ height: 60, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 }}>
            {top ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t.back} onPress={nav.pop} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="back" color={fg} width={2.4} />
              </Pressable>
            ) : <View style={{ paddingLeft: 4 }}><Logo size={32} /></View>}
            <View style={{ flex: 1 }}>
              {dark ? <Text style={{ fontSize: 11, fontWeight: '800', color: C.yellow, letterSpacing: 1 }}>{t.mgmt.toUpperCase()}</Text> : null}
              <Text numberOfLines={1} style={{ fontSize: 18, fontWeight: '800', color: fg }}>{title}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={() => setLang(lang === 'cz' ? 'de' : 'cz')}
              style={{ height: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, borderColor: dark ? '#4A4C63' : '#DDD6DD', justifyContent: 'center' }}>
              <Text style={{ fontWeight: '800', fontSize: 13, color: fg }}>{lang === 'cz' ? 'CZ · DE' : 'DE · CZ'}</Text>
            </Pressable>
            {!top ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t.logout} onPress={signOut} style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="logout" color={fg} size={20} />
              </Pressable>
            ) : null}
          </View>
        </View>
        <View style={{ flex: 1 }}>{content}</View>
        <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.line, paddingBottom: Math.max(insets.bottom, 8), paddingTop: 6 }}>
          {tabs.map((tb) => {
            const on = tb.key === tab;
            return (
              <Pressable key={tb.key} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => nav.setTab(tb.key)}
                style={{ flex: 1, alignItems: 'center', gap: 3, minHeight: 52, justifyContent: 'center' }}>
                <View style={{ width: 48, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.pink : 'transparent' }}>
                  <Icon name={tb.icon} color={on ? C.purple : C.muted} />
                </View>
                <Text style={{ fontSize: 11, fontWeight: '700', color: on ? C.purple : C.muted }}>{tb.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </NavCtx.Provider>
  );
}
