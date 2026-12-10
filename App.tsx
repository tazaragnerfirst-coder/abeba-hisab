import { ReactNode, useEffect, useRef, useState } from 'react';
import { setupReminders } from './src/reminders';
import { Animated, AppState, BackHandler, Easing, KeyboardAvoidingView, Pressable, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Figtree_400Regular, Figtree_700Bold, useFonts } from '@expo-google-fonts/figtree';
import NetInfo from '@react-native-community/netinfo';
import * as Updates from 'expo-updates';
import { StatusBar } from 'expo-status-bar';
import { Bills, NO_BILLS, addLines, addTo, dropBill, removeOne, restoreBill, setTag } from './src/bills';
import { getMeta, newId, setMeta } from './src/db';
import { Cart, Nav, Route } from './src/nav';
import { sync } from './src/sync';
import { C, DialogHost, Icon, T, ToastPill, toast } from './src/ui';
import Sale from './src/screens/Sale';
import Charge from './src/screens/Charge';
import Today from './src/screens/Today';
import History from './src/screens/History';
import Report from './src/screens/Report';
import SaleView from './src/screens/SaleView';
import Manage, { Settings } from './src/screens/Manage';
import { Edit, List } from './src/screens/Items';
import Count from './src/screens/Count';
import Damaged from './src/screens/Damaged';
import { NoteEdit, Notes } from './src/screens/Notes';

/** Downloads a new version quietly; it is used the next time the app opens. */
async function fetchUpdate() {
  if (__DEV__ || !Updates.isEnabled) return;
  try {
    if ((await Updates.checkForUpdateAsync()).isAvailable) await Updates.fetchUpdateAsync();
  } catch { /* no internet: try again later */ }
}

/** The new screen slides in a short way and fades in. */
function Slide({ dir, children }: { dir: number; children: ReactNode }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(t, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, []);
  return <Animated.View style={{ flex: 1, opacity: t, transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [dir * 48, 0] }) }] }}>{children}</Animated.View>;
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({ Figtree_400Regular, Figtree_700Bold });
  const [stack, setStack] = useState<Route[]>([{ name: 'sale' }]);
  // open bills stay on the phone, so closing the app does not lose them
  const [bills, setBills] = useState<Bills>(() => { try { return JSON.parse(getMeta('bills') ?? '') as Bills; } catch { return NO_BILLS; } });
  useEffect(() => { setupReminders(); }, []);
  useEffect(() => { setMeta('bills', JSON.stringify(bills)); }, [bills]);
  const route = stack[stack.length - 1];
  // which way the new screen comes in: from the right going forward, from the left going back
  const lastDepth = useRef(stack.length);
  const dir = stack.length > lastDepth.current ? 1 : stack.length < lastDepth.current ? -1 : 0;
  useEffect(() => { lastDepth.current = stack.length; });

  const nav: Nav = {
    go: (r) => setStack((s) => (r.name === 'sale' || r.name === 'today' || r.name === 'manage' ? [r] : [...s, r])),
    back: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : [{ name: 'sale' }])),
    home: () => setStack([{ name: 'sale' }]),
  };
  const cart: Cart = {
    ...bills,
    add: (lines, own) => { const id = newId(); setBills((b) => addLines(b, lines, id, own)); },
    addTo: (billId, lines) => setBills((b) => addTo(b, billId, lines)),
    setTag: (billId, tag) => setBills((b) => setTag(b, billId, tag)),
    // taking the last one of an item off a bill can be undone
    removeOne: (billId, itemId) => {
      const before = bills.list.find((x) => x.id === billId);
      const at = bills.list.findIndex((x) => x.id === billId);
      const line = before?.lines.find((l) => l.itemId === itemId);
      setBills((b) => removeOne(b, billId, itemId));
      if (before && line && line.qty === 1) toast(`${line.name} removed`, () => setBills((b) => (b.list.some((x) => x.id === billId) ? addTo(b, billId, [line]) : restoreBill(b, before, at))));
    },
    drop: (billId) => setBills((b) => dropBill(b, billId)),
    // the worker removes a whole bill: no question, just an Undo
    discard: (billId) => {
      const before = bills.list.find((x) => x.id === billId);
      const at = bills.list.findIndex((x) => x.id === billId);
      if (!before) return;
      const was = bills;
      setBills((b) => dropBill(b, billId));
      toast('Bill removed', () => setBills((b) => { const r = restoreBill(b, before, at); return was.active === billId ? { ...r, active: billId, pinned: was.pinned } : r; }));
    },
    select: (billId) => setBills((b) => ({ ...b, active: billId, pinned: billId !== null })),
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length === 1 && route.name === 'sale') return false;
      nav.back();
      return true;
    });
    return () => sub.remove();
  });

  useEffect(() => {
    const net = NetInfo.addEventListener((s) => { if (s.isConnected) { sync(); fetchUpdate(); } });
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') sync(); });
    const timer = setInterval(sync, 5 * 60 * 1000);
    return () => { net(); app.remove(); clearInterval(timer); };
  }, []);

  if (!fontsLoaded && !fontError) return null;

  const screen = () => {
    switch (route.name) {
      case 'sale': return null; // always drawn below, so coming back is instant
      case 'charge': return <Charge key={route.id} nav={nav} cart={cart} id={route.id} />;
      case 'today': return <Today nav={nav} />;
      case 'history': return <History nav={nav} />;
      case 'report': return <Report nav={nav} />;
      case 'saleView': return <SaleView key={route.id} nav={nav} id={route.id} />;
      case 'manage': return <Manage nav={nav} />;
      case 'settings': return <Settings nav={nav} />;
      case 'list': return <List key={route.kind} nav={nav} kind={route.kind} />;
      case 'item': return <Edit key={route.id ?? 'new'} nav={nav} kind={route.kind} id={route.id} />;
      case 'notes': return <Notes nav={nav} />;
      case 'note': return <NoteEdit key={route.id ?? 'new'} nav={nav} id={route.id} />;
      case 'damaged': return <Damaged nav={nav} />;
      case 'count': return <Count nav={nav} tab={route.tab} />;
    }
  };
  const tabs = route.name === 'sale' || route.name === 'today' || route.name === 'manage';
  const tab = (name: 'today' | 'manage', label: string) => (
    <Pressable accessibilityRole="tab" onPress={() => nav.go({ name })} style={{ width: 90, alignItems: 'center', padding: 8 }}>
      <Icon name={name} color={route.name === name ? C.orangeText : C.ink} />
      <T size={13} bold={route.name === name} color={route.name === name ? C.orangeText : C.muted}>{label}</T>
    </Pressable>
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar style="dark" />
        <DialogHost />
        <ToastPill />
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <View style={{ flex: 1 }}>
            <View style={{ flex: 1, display: route.name === 'sale' ? 'flex' : 'none' }}><Sale nav={nav} cart={cart} /></View>
            {route.name !== 'sale' && <Slide key={`${stack.length}${route.name}`} dir={dir}>{screen()}</Slide>}
          </View>
          {tabs && (
            <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingVertical: 8 }}>
              {tab('today', 'Today')}
              <Pressable accessibilityRole="button" accessibilityLabel="New sale" onPress={nav.home} style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="plus" size={30} color="#FFFFFF" />
              </Pressable>
              {tab('manage', 'Manage')}
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
