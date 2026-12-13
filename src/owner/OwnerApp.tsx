// The owner's app: same data and cloud copy as the worker app, but its own screens for managing the shop.
import { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Figtree_400Regular, Figtree_700Bold, useFonts } from '@expo-google-fonts/figtree';
import NetInfo from '@react-native-community/netinfo';
import { StatusBar } from 'expo-status-bar';
import { Nav, Route } from '../nav';
import { Slide } from '../slide';
import { needsAuth, refreshAll } from '../account';
import Auth from '../auth/Auth';
import { getMeta, setMeta, useData } from '../db';
import { fetchUpdate, restartIfReady } from '../update';
import { C, DialogHost, Icon, T, ToastPill } from '../ui';
import History from '../screens/History';
import SaleView from '../screens/SaleView';
import Manage, { Settings } from '../screens/Manage';
import { Edit, List } from '../screens/Items';
import Count from '../screens/Count';
import Damaged from '../screens/Damaged';
import { NoteEdit, Notes } from '../screens/Notes';
import OwnerHome from './OwnerHome';
import OwnerReports from './OwnerReports';
import Branches, { Branch } from './Branches';
import { setScope } from '../db';

const HOME: Route = { name: 'ownerHome' };
const ROOTS = ['ownerHome', 'history', 'manage', 'ownerReports', 'settings'];
const CHIPS = ['ownerHome', 'history', 'manage', 'ownerReports'];
const TABS: [Route['name'], string, 'today' | 'history' | 'manage' | 'note' | 'coin'][] = [
  ['ownerHome', 'Home', 'today'], ['history', 'Sales', 'history'], ['manage', 'Items', 'manage'], ['ownerReports', 'Reports', 'note'], ['settings', 'Settings', 'coin'],
];

export default function OwnerApp() {
  useData();
  const [opened, setOpened] = useState(false); // after creating the shop the owner first sees the shop code
  const [fontsLoaded, fontError] = useFonts({ Figtree_400Regular, Figtree_700Bold });
  const [stack, setStack] = useState<Route[]>([HOME]);
  const route = stack[stack.length - 1];
  const lastDepth = useRef(stack.length);
  const dir = stack.length > lastDepth.current ? 1 : stack.length < lastDepth.current ? -1 : 0;
  useEffect(() => { lastDepth.current = stack.length; });
  // a new version starts by itself, but only when no form is open
  const idle = useRef(true);
  idle.current = stack.length === 1;
  useEffect(() => { if (idle.current) restartIfReady(); }, [stack.length]);

  // which branches the owner is looking at: all of them, or one
  const [pick, setPick] = useState('all');
  const branches: { id: string; name: string }[] = (() => { try { return JSON.parse(getMeta('branches') ?? '[]'); } catch { return []; } })();
  const ids = branches.map((b) => b.id).join(',');
  useEffect(() => { setScope(pick === 'all' || !ids.split(',').includes(pick) ? ids.split(',').filter(Boolean) : [pick], ''); }, [pick, ids]);

  const nav: Nav = {
    go: (r) => setStack((s) => (ROOTS.includes(r.name) ? [r] : [...s, r])),
    back: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : [HOME])),
    home: () => setStack([HOME]),
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length === 1 && route.name === 'ownerHome') return false;
      nav.back();
      return true;
    });
    return () => sub.remove();
  });
  useEffect(() => {
    refreshAll();
    const net = NetInfo.addEventListener((s) => { if (s.isConnected) { refreshAll(); fetchUpdate().then((r) => r && idle.current && restartIfReady()); } });
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') { refreshAll(); fetchUpdate().then((r) => r && idle.current && restartIfReady()); } });
    const timer = setInterval(refreshAll, 2 * 60 * 1000);
    return () => { net(); app.remove(); clearInterval(timer); };
  }, []);

  if (!fontsLoaded && !fontError) return null;
  if (needsAuth(true) || (!opened && !!getMeta('justMade'))) return <SafeAreaProvider><StatusBar style="dark" /><Auth owner onOwnerReady={() => { setMeta('justMade', ''); setOpened(true); }} /></SafeAreaProvider>;

  const screen = () => {
    switch (route.name) {
      case 'ownerHome': return <OwnerHome nav={nav} />;
      case 'history': return <History nav={nav} />;
      case 'manage': return <Manage nav={nav} owner />;
      case 'ownerReports': return <OwnerReports nav={nav} />;
      case 'settings': return <Settings nav={nav} />;
      case 'branches': return <Branches nav={nav} />;
      case 'branch': return <Branch key={route.id} nav={nav} id={route.id} />;
      case 'saleView': return <SaleView key={route.id} nav={nav} id={route.id} />;
      case 'list': return <List key={route.kind} nav={nav} kind={route.kind} />;
      case 'item': return <Edit key={route.id ?? 'new'} nav={nav} kind={route.kind} id={route.id} />;
      case 'notes': return <Notes nav={nav} />;
      case 'note': return <NoteEdit key={route.id ?? 'new'} nav={nav} id={route.id} />;
      case 'damaged': return <Damaged nav={nav} />;
      case 'count': return <Count nav={nav} tab={route.tab} />;
      default: return null;
    }
  };
  const showTabs = ROOTS.includes(route.name);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar style="dark" />
        <DialogHost />
        <ToastPill />
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          {CHIPS.includes(route.name) && branches.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingTop: 12 }} style={{ flexGrow: 0 }}>
              {[{ id: 'all', name: 'All' }, ...branches].map((b) => (
                <Pressable key={b.id} accessibilityRole="button" onPress={() => setPick(b.id)} style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: pick === b.id ? C.ink : C.line, backgroundColor: pick === b.id ? C.ink : '#fff' }}>
                  <T size={13} color={pick === b.id ? '#fff' : C.ink}>{b.name}</T>
                </Pressable>
              ))}
            </ScrollView>
          )}
          <View style={{ flex: 1 }}><Slide key={`${stack.length}${route.name}`} dir={dir}>{screen()}</Slide></View>
          {showTabs && (
            <View style={{ flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 6 }}>
              {TABS.map(([name, label, icon]) => (
                <Pressable key={name} accessibilityRole="tab" onPress={() => nav.go({ name } as Route)} style={{ flex: 1, alignItems: 'center', padding: 6 }}>
                  <Icon name={icon} size={24} color={route.name === name ? C.orangeText : C.ink} />
                  <T size={12} bold={route.name === name} color={route.name === name ? C.orangeText : C.muted}>{label}</T>
                </Pressable>
              ))}
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
