import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { C, Loading, ToastProvider } from './src/components/ui';
import { AuthProvider, useAuth } from './src/lib/auth';
import { LangProvider } from './src/lib/i18n';
import { AdminApp } from './src/screens/admin';
import { Login, NoProfile } from './src/screens/login';
import { WorkerApp } from './src/screens/worker';
import { View } from 'react-native';

function Root() {
  const { ready, session, profile } = useAuth();
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.navy, justifyContent: 'center' }}><Loading /></View>;
  if (!session) return <Login />;
  if (!profile || !profile.active) return <NoProfile />;
  return profile.role === 'admin' ? <AdminApp /> : <WorkerApp />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <LangProvider>
        <AuthProvider>
          <ToastProvider>
            <StatusBar style="dark" />
            <Root />
          </ToastProvider>
        </AuthProvider>
      </LangProvider>
    </SafeAreaProvider>
  );
}
