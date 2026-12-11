import { useCallback, useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import {
  AppState, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, useColorScheme, useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { canReadAppleData, readAppleData, type AppleResult, type AppleSection } from './src/apple';
import { useDeviceBattery } from './src/battery';

const blue = '#195CCB';
const green = '#34C759';
const isWeb = Platform.OS === 'web';
const iCloudUrls = {
  calendar: 'https://www.icloud.com/calendar/',
  reminders: 'https://www.icloud.com/reminders/',
};
const themes = {
  light: { bg: '#F2F2F7', card: '#FFFFFF', fg: '#161618', muted: '#575761', line: '#E5E5EA' },
  dark: { bg: '#101114', card: '#202126', fg: '#FFFFFF', muted: '#AEAEBA', line: '#393940' },
};
type Theme = typeof themes.light;

const hapticStyles = [
  { title: 'Leicht', style: Haptics.ImpactFeedbackStyle.Light },
  { title: 'Mittel', style: Haptics.ImpactFeedbackStyle.Medium },
  { title: 'Stark', style: Haptics.ImpactFeedbackStyle.Heavy },
];

function Tile({ label, value, detail, color, theme }: {
  label: string; value: string; detail: string; color: string; theme: Theme;
}) {
  return (
    <View style={[s.tile, { backgroundColor: theme.card }]}>
      <View style={[s.dot, { backgroundColor: color }]} />
      <Text style={{ color: theme.muted, fontSize: 13 }}>{label}</Text>
      <Text style={[s.value, { color: theme.fg }]}>{value}</Text>
      <Text style={{ color: theme.muted, fontSize: 12 }}>{detail}</Text>
    </View>
  );
}

function Action({ title, onPress, disabled, role = 'button' }: {
  title: string; onPress: () => void; disabled?: boolean; role?: 'button' | 'link';
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.button, (pressed || disabled) && s.dimmed]}
    >
      <Text style={s.buttonText}>{title}</Text>
    </Pressable>
  );
}

function ApplePanel({ section, theme }: { section: AppleSection; theme: Theme }) {
  const title = section === 'calendar' ? 'Apple Kalender' : 'Apple Erinnerungen';
  const empty = section === 'calendar'
    ? 'Keine Termine in den nächsten 7 Tagen.'
    : 'Keine offenen Erinnerungen.';
  const [result, setResult] = useState<AppleResult>();
  const [loading, setLoading] = useState(canReadAppleData);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const mounted = useRef(false);

  const read = useCallback(async (requestAccess: boolean) => {
    if (pending.current) return;
    pending.current = true;
    setLoading(true);
    setError('');
    try {
      const current = await readAppleData(section, requestAccess);
      if (mounted.current) setResult(current);
    } catch {
      if (mounted.current) {
        setResult(undefined);
        setError('Daten konnten nicht geladen werden.');
      }
    } finally {
      pending.current = false;
      if (mounted.current) setLoading(false);
    }
  }, [section]);

  useEffect(() => {
    if (!canReadAppleData) return;
    mounted.current = true;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void read(false);
    });
    void read(false);
    return () => {
      mounted.current = false;
      subscription.remove();
    };
  }, [read]);

  return (
    <View style={[s.panel, { backgroundColor: theme.card }]}>
      <Text accessibilityRole="header" style={[s.section, { color: theme.fg }]}>{title}</Text>
      {isWeb && (
        <>
          <Text style={{ color: theme.muted }}>
            Das Dashboard kann im Browser keine iOS-Einträge lesen. Öffne deine synchronisierten Einträge direkt bei iCloud.
          </Text>
          <Action role="link" title={section === 'calendar' ? 'Kalender auf iCloud.com' : 'Erinnerungen auf iCloud.com'}
            onPress={() => {
              setError('');
              void Linking.openURL(iCloudUrls[section]).catch(() => setError('iCloud konnte nicht geöffnet werden.'));
            }} />
        </>
      )}
      {!isWeb && !canReadAppleData && (
        <Text style={{ color: theme.muted }}>Verfügbar im eigenen iOS-Entwicklungsbuild.</Text>
      )}
      {loading && !result && <Text style={{ color: theme.muted }}>Wird geladen …</Text>}
      {error !== '' && (
        <>
          <Text style={{ color: theme.muted }} accessibilityLiveRegion="polite">{error}</Text>
          {!isWeb && <Action title="Erneut versuchen" onPress={() => void read(false)} disabled={loading} />}
        </>
      )}
      {result?.kind === 'permission' && (
        <>
          <Text style={{ color: theme.muted }}>Erlaube den Zugriff, um deine Einträge hier zu sehen.</Text>
          {result.canAskAgain ? (
            <Action title="Zugriff erlauben" onPress={() => void read(true)} disabled={loading} />
          ) : (
            <Action title="iOS-Einstellungen öffnen" onPress={() => {
              void Linking.openSettings().catch(() => setError('Einstellungen konnten nicht geöffnet werden.'));
            }} />
          )}
        </>
      )}
      {result?.kind === 'items' && (
        <>
          {result.items.length === 0 && <Text style={{ color: theme.muted }}>{empty}</Text>}
          {result.items.map((item) => (
            <View key={item.key} style={[s.entry, { borderBottomColor: theme.line }]}>
              <Text style={[s.entryTitle, { color: theme.fg }]}>{item.title}</Text>
              <Text style={{ color: theme.muted }}>{item.detail}</Text>
            </View>
          ))}
          <Action title={loading ? 'Wird aktualisiert …' : 'Aktualisieren'} onPress={() => void read(false)} disabled={loading} />
        </>
      )}
    </View>
  );
}

function Dashboard() {
  const { width } = useWindowDimensions();
  const wide = isWeb && width >= 820;
  const dark = useColorScheme() === 'dark';
  const theme = dark ? themes.dark : themes.light;
  const { percent, lowPower } = useDeviceBattery();
  const [clicks, setClicks] = useState(0);
  const [hapticError, setHapticError] = useState(false);
  const [date, setDate] = useState(() => new Date());
  const canTestHaptics = Platform.OS === 'ios' && !lowPower;

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setDate(new Date());
    });
    const timer = setInterval(() => setDate(new Date()), 60_000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, []);

  async function testHaptics(style: Haptics.ImpactFeedbackStyle) {
    try {
      await Haptics.impactAsync(style);
      setClicks((previous) => previous + 1);
      setHapticError(false);
    } catch {
      setHapticError(true);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <ScrollView contentContainerStyle={[s.container, wide && s.wideContainer]}>
        <Text style={{ color: theme.muted }}>
          {date.toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' })}
        </Text>
        <Text accessibilityRole="header" style={[s.heading, { color: theme.fg }]}>Mein Dashboard</Text>
        <Text style={{ color: theme.muted, marginBottom: 24 }}>{isWeb ? 'Web-App' : 'Native iOS Preview'}</Text>

        <View style={wide && s.tileGrid}>
          <View style={[s.row, wide && s.column]}>
            <Tile label="Akkustand" value={percent === null ? '–' : `${percent} %`}
              detail={isWeb ? 'Im Browser nicht verfügbar' : lowPower ? 'Stromsparmodus' :
                percent === null ? 'Keine Akkudaten' : 'Live-Gerätedaten'}
              color={green} theme={theme} />
            <Tile label="Portfolio" value="63 SOL" detail="Solana · Demo" color="#AF52DE" theme={theme} />
          </View>

          <View style={[s.row, wide && s.column]}>
            <Tile label="GitHub" value="Projekte" detail="Noch nicht verbunden" color={blue} theme={theme} />
            <Tile label="Kalender" value={String(date.getDate())}
              detail={date.toLocaleDateString('de-AT', { month: 'long' })}
              color="#FF453A" theme={theme} />
          </View>
        </View>

        <View style={wide && s.panelGrid}>
          <View style={wide && s.panelColumn}><ApplePanel section="calendar" theme={theme} /></View>
          <View style={wide && s.panelColumn}><ApplePanel section="reminders" theme={theme} /></View>
        </View>

        <View style={[s.panel, { backgroundColor: theme.card }]}>
          <Text accessibilityRole="header" style={[s.section, { color: theme.fg }]}>Native Funktionen</Text>
          {!isWeb && <Text style={{ color: theme.muted }}>Akku</Text>}
          {percent !== null && (
            <View accessibilityRole="progressbar" accessibilityLabel="Akkustand"
              accessibilityValue={{ min: 0, max: 100, now: percent }}
              style={[s.track, { backgroundColor: theme.line }]}>
              <View style={[s.track, { width: `${percent}%`, backgroundColor: green }]} />
            </View>
          )}
          {isWeb && <Text style={{ color: theme.muted }}>Akkustand, Stromsparmodus und Taptic Engine sind im nativen iOS-Build verfügbar.</Text>}
          {!isWeb && (
            <>
              <Text style={{ color: theme.fg, marginTop: 16 }}>Taptic Engine testen</Text>
              {Platform.OS !== 'ios' && <Text style={{ color: theme.muted }}>Am iPhone verfügbar.</Text>}
              {lowPower && <Text style={{ color: theme.muted }}>Im Stromsparmodus pausiert.</Text>}
              {hapticStyles.map(({ title, style }) => (
                <Action key={title} title={title} onPress={() => void testHaptics(style)} disabled={!canTestHaptics} />
              ))}
              <Text style={{ color: theme.muted }} accessibilityLiveRegion="polite">
                {hapticError ? 'Haptik konnte nicht ausgelöst werden.' : `Tests: ${clicks}`}
              </Text>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Dashboard />
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  container: { width: '100%', maxWidth: 620, alignSelf: 'center', padding: 20, paddingTop: 16 },
  wideContainer: { maxWidth: 960, paddingTop: 32 },
  tileGrid: { flexDirection: 'row', gap: 12 },
  column: { flex: 1, minWidth: 0 },
  panelGrid: { flexDirection: 'row', gap: 12 },
  panelColumn: { flex: 1, minWidth: 0 },
  heading: { fontSize: 32, fontWeight: '700', letterSpacing: -1, marginVertical: 6 },
  row: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  tile: { flex: 1, padding: 16, borderRadius: 22, minHeight: 140, justifyContent: 'space-between', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  value: { fontSize: 25, fontWeight: '700' },
  panel: { padding: 20, borderRadius: 22, marginTop: 12, gap: 8 },
  section: { fontSize: 20, fontWeight: '600', marginBottom: 4 },
  entry: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 8, gap: 4 },
  entryTitle: { fontSize: 16, fontWeight: '600' },
  track: { height: 8, borderRadius: 8 },
  button: {
    backgroundColor: blue, padding: 12, minHeight: 44, borderRadius: 13,
    alignItems: 'center', justifyContent: 'center', marginTop: 4,
  },
  dimmed: { opacity: 0.55 },
  buttonText: { color: '#FFFFFF', fontWeight: '600', fontSize: 15 },
});
