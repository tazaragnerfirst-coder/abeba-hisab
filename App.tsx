import { useEffect, useRef, useState } from 'react';
import { setupReminders } from './src/reminders';
import { AppState, BackHandler, KeyboardAvoidingView, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Figtree_400Regular, Figtree_700Bold, useFonts } from '@expo-google-fonts/figtree';
import NetInfo from '@react-native-community/netinfo';
import { StatusBar } from 'expo-status-bar';
import { Bills, NO_BILLS, addLines, addTo, dropBill, removeOne, restoreBill, setTag } from './src/bills';
import { getMeta, newId, setMeta, useData } from './src/db';
import { Cart, Nav, Route } from './src/nav';
import { refreshAll } from './src/account';
import { Slide } from './src/slide';
import { fetchUpdate, restartIfReady } from './src/update';
import UpdatingSplash from './src/UpdatingSplash';
import { OWNER } from './src/variant';
import OwnerApp from './src/owner/OwnerApp';
import { C, DialogHost, ToastPill, toast } from './src/ui';
import { W } from './src/wallet';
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
import { EditAll, StockIn } from './src/screens/QuickEdit';

function WorkerApp() {
  useData(); // sign-in state changes show up at once
  const [fontsLoaded, fontError] = useFonts({ Figtree_400Regular, Figtree_700Bold });
  const [stack, setStack] = useState<Route[]>([{ name: 'today' }]);
  // open bills stay on the phone, so closing the app does not lose them
  const [bills, setBills] = useState<Bills>(() => { try { return JSON.parse(getMeta('bills') ?? '') as Bills; } catch { return NO_BILLS; } });
  useEffect(() => { setupReminders(); }, []);
  useEffect(() => { setMeta('bills', JSON.stringify(bills)); }, [bills]);
  const route = stack[stack.length - 1];
  // which way the new screen comes in: from the right going forward, from the left going back
  const lastDepth = useRef(stack.length);
  const dir = stack.length > lastDepth.current ? 1 : stack.length < lastDepth.current ? -1 : 0;
  useEffect(() => { lastDepth.current = stack.length; });
  // a new version starts by itself, but only when no form is open
  const idle = useRef(true);
  idle.current = stack.length === 1;
  useEffect(() => { if (idle.current) restartIfReady(); }, [stack.length]);

  const nav: Nav = {
    go: (r) => setStack((s) => (r.name === 'today' ? [r] : r.name === 'sale' && s[s.length - 1].name === 'sale' ? s : [...s, r])),
    back: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : [{ name: 'today' }])),
    home: () => setStack([{ name: 'today' }]),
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
      if (stack.length === 1 && route.name === 'today') return false;
      nav.back();
      return true;
    });
    return () => sub.remove();
  });

  useEffect(() => {
    const net = NetInfo.addEventListener((s) => { if (s.isConnected) { refreshAll(); fetchUpdate().then((r) => r && idle.current && restartIfReady()); } });
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') { refreshAll(); fetchUpdate().then((r) => r && idle.current && restartIfReady()); } });
    const timer = setInterval(refreshAll, 5 * 60 * 1000);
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
      case 'editAll': return <EditAll nav={nav} />;
      case 'stockIn': return <StockIn nav={nav} />;
      case 'notes': return <Notes nav={nav} />;
      case 'note': return <NoteEdit key={route.id ?? 'new'} nav={nav} id={route.id} />;
      case 'damaged': return <Damaged nav={nav} />;
      case 'count': return <Count nav={nav} tab={route.tab} />;
    }
  };
  return (
    <SafeAreaProvider>
      <SafeAreaView edges={route.name === 'today' ? ['left', 'right'] : ['left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: route.name === 'today' ? W.dark : W.sheet }}>
        <StatusBar style="dark" />
        <DialogHost />
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <View style={{ flex: 1 }}>
            <View style={{ flex: 1, display: route.name === 'sale' ? 'flex' : 'none' }}><Sale nav={nav} cart={cart} showerAsk={route.name === 'sale' ? route.shower : undefined} /></View>
            {route.name !== 'sale' && <Slide key={`${stack.length}${route.name}`} dir={dir}>{screen()}</Slide>}
          </View>
        </KeyboardAvoidingView>
        <ToastPill />
      </SafeAreaView>
      <UpdatingSplash />
    </SafeAreaProvider>
  );
}

export default function App() {
  return OWNER ? <OwnerApp /> : <WorkerApp />;
}
