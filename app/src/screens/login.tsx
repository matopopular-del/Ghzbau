import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, C, Logo } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useLang } from '../lib/i18n';
import { supabase } from '../lib/supabase';

const inputStyle = { fontSize: 16, paddingHorizontal: 14, paddingVertical: 12, minHeight: 50, borderRadius: 12, borderWidth: 1.5, borderColor: '#4A4C63', backgroundColor: '#26283F', color: '#fff' } as const;

export function Login() {
  const { t, lang, setLang } = useLang();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setErr('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setErr(t.loginError);
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.navy }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'flex-end' }}>
          <Pressable onPress={() => setLang(lang === 'cz' ? 'de' : 'cz')} style={{ height: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, borderColor: '#4A4C63', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>{lang === 'cz' ? 'CZ · DE' : 'DE · CZ'}</Text>
          </Pressable>
        </View>
        <View style={{ flex: 1, justifyContent: 'center', gap: 12, minHeight: 220 }}>
          <Logo size={84} />
          <Text style={{ color: '#fff', fontSize: 32, fontWeight: '800' }}>GHZ Bau</Text>
          <Text style={{ color: '#C9C6D6', fontSize: 17 }}>Firemní aplikace · Firmen-App</Text>
        </View>
        <Text style={{ color: '#fff', fontWeight: '700' }}>{t.email}</Text>
        <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" style={inputStyle} />
        <Text style={{ color: '#fff', fontWeight: '700' }}>{t.password}</Text>
        <TextInput value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" style={inputStyle} onSubmitEditing={submit} />
        {err ? <Text style={{ color: '#FFB4B4', fontWeight: '700' }}>{err}</Text> : null}
        <Btn kind="yellow" title={busy ? t.loading : t.login} onPress={submit} disabled={busy || !email || !password} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function NoProfile() {
  const { signOut, profileError, reloadProfile } = useAuth();
  const { t } = useLang();
  return (
    <View style={{ flex: 1, backgroundColor: C.navy, justifyContent: 'center', padding: 24, gap: 16 }}>
      <Logo size={64} />
      <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>Účet není aktivní. Obrať se na vedení. · Konto ist nicht aktiv. Bitte an die Leitung wenden.</Text>
      {profileError ? <Text selectable style={{ color: '#FFB4B4', fontSize: 13 }}>{profileError}</Text> : null}
      <Btn kind="soft" title="↻" onPress={reloadProfile} />
      <Btn kind="yellow" title={t.logout} onPress={signOut} />
    </View>
  );
}
