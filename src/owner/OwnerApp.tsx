// The owner's app: same data and cloud copy as the worker app, but its own screens for managing the shop.
import { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, KeyboardAvoidingView, Pressable, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Figtree_400Regular, Figtree_700Bold, useFonts } from '@expo-google-fonts/figtree';
import NetInfo from '@react-native-community/netinfo';
import { StatusBar } from 'expo-status-bar';
import { Nav, Route } from '../nav';
import { Slide } from '../slide';
import { syncAll } from '../sync';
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

const HOME: Route = { name: 'ownerHome' };
const ROOTS = ['ownerHome', 'history', 'manage', 'ownerReports', 'settings'];
const TABS: [Route['name'], string, 'today' | 'history' | 'manage' | 'note' | 'coin'][] = [
  ['ownerHome', 'Home', 'today'], ['history', 'Sales', 'history'], ['manage', 'Items', 'manage'], ['ownerReports', 'Reports', 'note'], ['settings', 'Settings', 'coin'],
];

export default function OwnerApp() {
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
    syncAll();
    const net = NetInfo.addEventListener((s) => { if (s.isConnected) { syncAll(); fetchUpdate().then((r) => r && idle.current && restartIfReady()); } });
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') { syncAll(); fetchUpdate().then((r) => r && idle.current && restartIfReady()); } });
    const timer = setInterval(syncAll, 2 * 60 * 1000);
    return () => { net(); app.remove(); clearInterval(timer); };
  }, []);

  if (!fontsLoaded && !fontError) return null;

  const screen = () => {
    switch (route.name) {
      case 'ownerHome': return <OwnerHome nav={nav} />;
      case 'history': return <History nav={nav} />;
      case 'manage': return <Manage nav={nav} owner />;
      case 'ownerReports': return <OwnerReports nav={nav} />;
      case 'settings': return <Settings nav={nav} />;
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
