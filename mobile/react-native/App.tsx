import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  clearTokens,
  loadTokens,
  useLabsphereAuth,
  type Tokens,
} from './src/auth';
import { MODULES, type Module } from './src/catalog';
import { HomeScreen, ListScreen, LoginScreen } from './src/screens';

export default function App() {
  const auth = useLabsphereAuth();
  const [session, setSession] = useState<Tokens | null>(null);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<Module | null>(null);

  useEffect(() => {
    loadTokens()
      .then((stored) => setSession(stored))
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (auth.tokens) setSession(auth.tokens);
  }, [auth.tokens]);

  async function signOut() {
    await clearTokens();
    setSession(null);
    setSelected(null);
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {!ready ? (
          <View style={styles.loading}>
            <ActivityIndicator color="#087f73" />
          </View>
        ) : !session ? (
          <LoginScreen
            busy={auth.busy}
            error={auth.error}
            ready={auth.ready}
            onSignIn={auth.signIn}
          />
        ) : selected ? (
          <ListScreen
            module={selected}
            token={session.accessToken}
            onBack={() => setSelected(null)}
          />
        ) : (
          <HomeScreen
            modules={MODULES}
            onOpen={setSelected}
            onSignOut={() => void signOut()}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f4f7f6' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
