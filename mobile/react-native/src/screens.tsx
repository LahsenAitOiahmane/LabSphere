import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from 'react-native';
import { apiGet } from './api';
import type { Module } from './catalog';
import { makeScaledStyles } from './scale';

type LoginProps = {
  busy: boolean;
  error: string | null;
  ready: boolean;
  onSignIn: () => void;
};

export function LoginScreen({ busy, error, ready, onSignIn }: LoginProps) {
  const styles = useStyles();
  return (
    <View style={styles.center}>
      <Text style={styles.brand}>LabSphere</Text>
      <Text style={styles.lead}>
        Plateforme CAC-UCA : équipements, maintenance, étalonnage, stock,
        documents et alertes.
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={!ready || busy}
        onPress={onSignIn}
        style={({ pressed }) => [
          styles.primary,
          pressed && styles.pressed,
          (!ready || busy) && styles.disabled,
        ]}
      >
        {busy ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.primaryLabel}>
            {ready ? 'Se connecter avec Keycloak' : 'Configuration…'}
          </Text>
        )}
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Text style={styles.note}>
        La connexion utilise OIDC + PKCE. Aucun mot de passe n’est stocké dans
        l’application.
      </Text>
    </View>
  );
}

type HomeProps = {
  modules: Module[];
  onOpen: (module: Module) => void;
  onSignOut: () => void;
};

export function HomeScreen({ modules, onOpen, onSignOut }: HomeProps) {
  const styles = useStyles();
  return (
    <View style={styles.flex}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>ESPACE DE TRAVAIL</Text>
          <Text style={styles.title}>Bonjour</Text>
        </View>
        <Pressable onPress={onSignOut} style={styles.linkButton}>
          <Text style={styles.link}>Quitter</Text>
        </Pressable>
      </View>
      <FlatList
        data={modules}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => onOpen(item)}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          >
            <Text style={styles.cardTitle}>{item.label}</Text>
            <Text style={styles.cardHint}>{item.hint}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

type ListProps = {
  module: Module;
  token: string;
  onBack: () => void;
};

function itemsOf(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    for (const key of ['content', 'items', 'data', 'results']) {
      if (Array.isArray(record[key])) return record[key] as unknown[];
    }
  }
  return [];
}

function describe(item: unknown): { title: string; detail: string } {
  if (!item || typeof item !== 'object') {
    return { title: String(item), detail: '' };
  }
  const record = item as Record<string, unknown>;
  const title = String(
    record.name ??
      record.label ??
      record.title ??
      record.code ??
      record.id ??
      'Élément',
  );
  const flags = [
    record.status,
    record.severity,
    record.level,
    record.state,
    record.category,
  ]
    .filter((value) => typeof value === 'string' && value.length > 0)
    .join(' · ');
  return { title, detail: flags };
}

export function ListScreen({ module, token, onBack }: ListProps) {
  const styles = useStyles();
  const [items, setItems] = useState<unknown[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const load = useCallback(
    (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      apiGet<unknown>(module.endpoint, token, signal)
        .then((payload) => setItems(itemsOf(payload)))
        .catch((cause: unknown) => {
          if (cause instanceof DOMException && cause.name === 'AbortError') {
            return;
          }
          setError(
            cause instanceof Error ? cause.message : 'Chargement impossible.',
          );
        })
        .finally(() => setLoading(false));
    },
    [module.endpoint, token, reload],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <View style={styles.flex}>
      <View style={styles.header}>
        <Pressable onPress={onBack} style={styles.linkButton}>
          <Text style={styles.link}>← Retour</Text>
        </Pressable>
        <Text style={styles.title}>{module.label}</Text>
      </View>
      {loading ? <ActivityIndicator color="#087f73" /> : null}
      {error ? (
        <View style={styles.center}>
          <Text style={styles.error}>{error}</Text>
          <Pressable
            onPress={() => setReload((value) => value + 1)}
            style={styles.primary}
          >
            <Text style={styles.primaryLabel}>Réessayer</Text>
          </Pressable>
        </View>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <Text style={styles.note}>Aucune donnée accessible pour ce rôle.</Text>
      ) : null}
      <FlatList
        data={items}
        keyExtractor={(_, index) => String(index)}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => setReload((value) => value + 1)}
          />
        }
        renderItem={({ item }) => {
          const view = describe(item);
          return (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{view.title}</Text>
              {view.detail ? (
                <Text style={styles.cardHint}>{view.detail}</Text>
              ) : null}
            </View>
          );
        }}
      />
    </View>
  );
}

const useStyles = makeScaledStyles((s) => ({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', padding: s(24) },
  brand: { fontSize: s(34), fontWeight: '700', color: '#087f73' },
  lead: {
    marginTop: s(12),
    fontSize: s(16),
    lineHeight: s(24),
    color: '#47645f',
  },
  primary: {
    marginTop: s(24),
    backgroundColor: '#087f73',
    borderRadius: 999,
    paddingVertical: s(14),
    paddingHorizontal: s(24),
    alignItems: 'center',
  },
  primaryLabel: { color: '#ffffff', fontWeight: '600', fontSize: s(16) },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  error: { marginTop: s(16), fontSize: s(14), color: '#b42318' },
  note: {
    marginTop: s(16),
    fontSize: s(13),
    lineHeight: s(19),
    color: '#6b7f7b',
  },
  header: {
    paddingHorizontal: s(20),
    paddingTop: s(18),
    paddingBottom: s(8),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: { fontSize: s(11), letterSpacing: s(1.2), color: '#6b7f7b' },
  title: { fontSize: s(24), fontWeight: '700', color: '#123b36' },
  linkButton: { paddingVertical: s(8), paddingHorizontal: s(10) },
  link: { fontSize: s(14), color: '#087f73', fontWeight: '600' },
  list: { padding: s(16), gap: s(10) },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: s(16),
    padding: s(16),
    borderWidth: 1,
    borderColor: '#dce7e4',
  },
  cardTitle: { fontSize: s(16), fontWeight: '600', color: '#123b36' },
  cardHint: { marginTop: s(4), fontSize: s(13), color: '#6b7f7b' },
}));
