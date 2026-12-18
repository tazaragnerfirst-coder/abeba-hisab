// Sign in, sign up, join a shop and wait for approval. Phone number + 6-digit PIN; no SMS and no email.
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Keyboard, Pressable, ScrollView, Share, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { checkStatus, createShop, joinNow, signInPhone, signOut, signUp } from '../account';
import { cleanCode, phoneDigits, phoneShow, validPin } from '../account-logic';
import { getMeta, setMeta, useData } from '../db';
import { syncAll } from '../sync';
import { C, F, Press, T } from '../ui';
import Bloom, { Art } from './Bloom';

type Step = 'welcome' | 'pin' | 'create' | 'newpin' | 'join' | 'waiting' | 'ready';
const ARTS: Record<Step, Art> = {
  welcome: { x: 215, y: 120, s: 1, r: 10 }, pin: { x: 225, y: 76, s: 0.7, r: 30 }, create: { x: 70, y: 84, s: 0.62, r: 5 },
  newpin: { x: 232, y: 74, s: 0.68, r: 22 }, join: { x: 228, y: 80, s: 0.64, r: 40 }, waiting: { x: 222, y: 78, s: 0.66, r: 0 }, ready: { x: 222, y: 76, s: 0.68, r: 15 },
};
const INK = '#1B1B1F';

function Screen({ step, children }: { step: Step; children: ReactNode }) {
  const top = useSafeAreaInsets().top;
  const tall = step === 'welcome';
  const h = tall ? 250 : 170;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#FFE0BF' }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" bounces={false}>
      <View style={{ height: h + top, overflow: 'hidden' }}>
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: h + top }}><Bloom w={300} h={h} {...ARTS[step]} /></View>
        <View style={{ position: 'absolute', left: 22, top: top + 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 26, height: 26, borderRadius: 9, backgroundColor: INK, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 12, height: 12, borderRadius: 6, borderBottomLeftRadius: 0, backgroundColor: '#FFB766', transform: [{ rotate: '-45deg' }] }} /></View>
          <T bold>Abeba Hisab</T>
        </View>
        {tall && <T size={13} color="#6B3A0E" style={{ position: 'absolute', left: 22, bottom: 44 }}>{'Flowers, plants and showers.\nSimple daily accounts.'}</T>}
      </View>
      <View style={{ flex: 1, marginTop: -26, backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, gap: 12 }}>{children}</View>
    </ScrollView>
  );
}

const Title = ({ children }: { children: ReactNode }) => <T size={24} bold>{children}</T>;
const Sub = ({ children, center }: { children: ReactNode; center?: boolean }) => <T size={14} color={C.muted} style={center ? { textAlign: 'center' } : undefined}>{children}</T>;
const Err = ({ text }: { text: string }) => (text ? <T size={14} bold color={C.red}>{text}</T> : null);

function Cta({ label, onPress, disabled, orange }: { label: string; onPress: () => void; disabled?: boolean; orange?: boolean }) {
  return (
    <Press accessibilityRole="button" disabled={disabled} onPress={onPress} style={{ marginTop: 'auto', backgroundColor: orange ? '#F6A35B' : INK, opacity: disabled ? 0.35 : 1, borderRadius: 26, paddingVertical: 15, alignItems: 'center' }}>
      <T bold color={orange ? '#000' : '#fff'}>{label}</T>
    </Press>
  );
}
const Link = ({ lead, label, onPress }: { lead: string; label: string; onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="link" style={{ alignItems: 'center', paddingVertical: 4 }}><T size={14} color={C.muted}>{lead} <T size={14} bold color={C.orangeText}>{label}</T></T></Pressable>
);

function Steps({ at }: { at: number }) {
  return <View style={{ flexDirection: 'row', gap: 6 }}>{[0, 1, 2].map((i) => <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= at ? C.orange : '#E3E3E8' }} />)}</View>;
}

function PhoneBox({ digits, onChange }: { digits: string; onChange: (d: string) => void }) {
  const [focus, setFocus] = useState(false);
  const ok = !!phoneDigits(digits);
  return (
    <View style={{ gap: 8 }}>
      <T size={12} bold color={C.muted} style={{ letterSpacing: 0.7, textTransform: 'uppercase' }}>Phone number</T>
      <View style={{ flexDirection: 'row', alignItems: 'stretch', borderWidth: 1.5, borderColor: focus ? INK : '#E3E3E8', borderRadius: 16, backgroundColor: focus ? '#fff' : C.soft, overflow: 'hidden' }}>
        <View style={{ paddingHorizontal: 14, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.03)', borderRightWidth: 1.5, borderRightColor: '#E3E3E8' }}><T size={17} bold>+251</T></View>
        <TextInput
          accessibilityLabel="Phone number" value={phoneShow(digits)} keyboardType="number-pad" placeholder="911 23 45 67" placeholderTextColor="#A5A8B3" maxLength={13}
          onChangeText={(t) => onChange(phoneDigits(t) || t.replace(/\D/g, '').replace(/^251/, '').replace(/^0/, '').slice(0, 9))}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} selectionColor={INK}
          style={{ flex: 1, paddingHorizontal: 12, paddingVertical: 14, fontSize: 20, fontFamily: F.regular, color: C.ink }}
        />
        {ok && <View style={{ alignSelf: 'center', marginRight: 8, width: 20, height: 20, borderRadius: 10, backgroundColor: '#E6F3EA', alignItems: 'center', justifyContent: 'center' }}><T size={12} bold color="#1E7A46">✓</T></View>}
      </View>
    </View>
  );
}

function PinPad({ value, onChange, onForgot }: { value: string; onChange: (v: string) => void; onForgot?: () => void }) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'x', '0', '<'];
  const press = (k: string) => { if (k === '<') onChange(value.slice(0, -1)); else if (k !== 'x' && value.length < 6) onChange(value + k); };
  return (
    <View style={{ gap: 14, marginTop: 'auto' }}>
      <View style={{ flexDirection: 'row', gap: 14, justifyContent: 'center' }}>
        {Array.from({ length: 6 }, (_, i) => <View key={i} style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: i < value.length ? INK : '#C9C9D0', backgroundColor: i < value.length ? INK : 'transparent' }} />)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {keys.map((k) => (
          <Press key={k} accessibilityLabel={k === '<' ? 'Delete' : k === 'x' ? 'Forgot PIN' : k} onPress={() => (k === 'x' ? onForgot?.() : press(k))} style={{ width: '31.5%', flexGrow: 1, height: 48, borderRadius: 16, backgroundColor: k === 'x' || k === '<' ? 'transparent' : C.soft, alignItems: 'center', justifyContent: 'center' }}>
            <T size={k === 'x' ? 14 : 21} color={k === 'x' || k === '<' ? C.muted : C.ink}>{k === '<' ? '⌫' : k === 'x' ? (onForgot ? 'Forgot?' : '') : k}</T>
          </Press>
        ))}
      </View>
    </View>
  );
}

function Waiting({ status, branch, onBack, onSkip }: { status: string; branch: string; onBack: () => void; onSkip?: () => void }) {
  const rings = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const float = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loops = rings.map((v, i) => Animated.loop(Animated.sequence([Animated.delay(i * 1050), Animated.timing(v, { toValue: 1, duration: 3200, easing: Easing.bezier(0.2, 0.6, 0.3, 1), useNativeDriver: true })])));
    const fl = Animated.loop(Animated.sequence([Animated.timing(float, { toValue: 1, duration: 1600, useNativeDriver: true }), Animated.timing(float, { toValue: 0, duration: 1600, useNativeDriver: true })]));
    loops.forEach((l) => l.start()); fl.start();
    return () => { loops.forEach((l) => l.stop()); fl.stop(); };
  }, []);
  const blocked = status === 'rejected' || status === 'removed';
  const dot = (state: 'done' | 'now' | 'todo', last?: boolean, label?: string, sub?: string) => (
    <View style={{ flexDirection: 'row', gap: 12, paddingBottom: last ? 0 : 12 }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: state === 'done' ? '#3C8F5E' : state === 'now' ? '#F3B27A' : '#E3E3E8', backgroundColor: state === 'done' ? '#3C8F5E' : '#fff', alignItems: 'center', justifyContent: 'center' }}>{state === 'done' && <T size={11} bold color="#fff">✓</T>}</View>
      <View><T color={state === 'todo' ? C.muted : C.ink}>{label}</T>{!!sub && <T size={12} color={C.muted}>{sub}</T>}</View>
    </View>
  );
  return (
    <>
      <View style={{ height: 112, alignItems: 'center', justifyContent: 'center' }}>
        {!blocked && rings.map((v, i) => <Animated.View key={i} style={{ position: 'absolute', width: 112, height: 112, borderRadius: 56, borderWidth: 1.5, borderColor: '#F3B27A', opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.75, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.2] }) }] }} />)}
        <Animated.View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: blocked ? '#EEE' : '#F8B97B', alignItems: 'center', justifyContent: 'center', transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }] }}>
          <Svg width={30} height={30} viewBox="0 0 24 24" fill="none"><Rect x={3} y={5} width={18} height={14} rx={3} stroke="#8A4A12" strokeWidth={1.8} /><Path d="M4 7.5 12 13l8-5.5" stroke="#8A4A12" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></Svg>
        </Animated.View>
      </View>
      <T size={21} bold style={{ textAlign: 'center' }}>{blocked ? (status === 'removed' ? 'Removed from the shop' : 'Request declined') : 'Waiting for approval'}</T>
      {blocked ? <Sub center>Ask the owner if this is a mistake.</Sub> : (
        <View style={{ marginVertical: 4 }}>{dot('done', false, 'Request sent')}{dot('now', false, 'Owner is reviewing', getMeta('shop') ? `Shop ${getMeta('shop')}` : '')}{dot('todo', true, 'Your shop opens')}</View>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderColor: '#E3E3E8', borderRadius: 16, padding: 10, backgroundColor: C.soft }}>
        <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: '#F8B97B', alignItems: 'center', justifyContent: 'center' }}><T bold>{(branch || '?')[0].toUpperCase()}</T></View>
        <View style={{ flex: 1 }}><T bold>{branch || 'Branch'}</T><T size={12} color={C.muted}>{`+251 ${phoneShow(getMeta('phone') ?? '')}`}</T></View>
      </View>
      <Cta label={blocked ? 'Sign out' : 'Check now'} onPress={blocked ? onBack : () => { checkStatus().then(() => syncAll()); }} />
      {!blocked && onSkip && <Link lead="Need to sell now?" label="Use the app first" onPress={onSkip} />}
      {!blocked && <Link lead="Not you?" label="Sign out" onPress={onBack} />}
    </>
  );
}

export default function Auth({ owner, onOwnerReady }: { owner: boolean; onOwnerReady: () => void }) {
  useData();
  const initial = (): Step => (owner ? (getMeta('refresh') ? 'ready' : 'welcome') : getMeta('refresh') && getMeta('shop') && getMeta('status') === 'pending' ? 'waiting' : 'join');
  const [step, setStep] = useState<Step>(initial);
  const [digits, setDigits] = useState('');
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [first, setFirst] = useState('');
  const [code, setCode] = useState('');
  const [branch, setBranch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [made, setMade] = useState('');
  const go = (s: Step) => { setError(''); setPin(''); setFirst(''); setStep(s); };
  const run = async (job: () => Promise<void>) => { setBusy(true); setError(''); try { await job(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); setPin(''); setFirst(''); } finally { setBusy(false); } };

  // the owner's phone has no shop yet after sign-up: make it once
  const afterAuth = async (next: 'ready' | 'join' | 'create') => {
    const role = getMeta('role');
    if (next === 'ready' && role && (role === 'owner') !== owner) { signOut(); throw new Error(owner ? 'This number belongs to a worker. Use the Abeba Hisab app.' : 'This number belongs to the owner. Use the Abeba Owner app.'); }
    if (owner && (next === 'join' || next === 'create')) { setMade(await createShop(name || 'My shop')); setMeta('justMade', '1'); setStep('ready'); return; }
    if (next === 'join') { setStep('join'); return; }
    syncAll();
  };

  // while waiting, ask the owner's decision every few seconds
  useEffect(() => {
    if (step !== 'waiting' || owner) return;
    const t = setInterval(() => { checkStatus().then(() => syncAll()); }, 5000);
    return () => clearInterval(t);
  }, [step, owner]);
  useEffect(() => { if (step === 'waiting' && getMeta('refresh') && !getMeta('shop')) setStep(owner ? 'ready' : 'join'); });

  const status = getMeta('status') || 'pending';
  const full = phoneDigits(digits);

  if (step === 'welcome') return (
    <Screen step="welcome">
      <Title>Welcome back</Title><Sub>Enter your phone number to sign in.</Sub>
      <PhoneBox digits={digits} onChange={setDigits} />
      <Err text={error} />
      <Cta label="Continue" disabled={!full} onPress={() => { Keyboard.dismiss(); go('pin'); }} />
      <Link lead="New here?" label="Create an account" onPress={() => go('create')} />
    </Screen>
  );
  if (step === 'pin') return (
    <Screen step="pin">
      <Title>Enter your PIN</Title><Sub>{`Signing in as +251 ${phoneShow(full || digits)}`}</Sub>
      <Err text={busy ? 'Please wait...' : error} />
      <PinPad value={pin} onForgot={() => setError('PIN reset is not available yet. Ask the owner for help.')} onChange={(v) => { setPin(v); if (validPin(v)) run(async () => afterAuth(await signInPhone(full, v))); }} />
      <Link lead="Not your number?" label="Go back" onPress={() => go('welcome')} />
    </Screen>
  );
  if (step === 'create') return (
    <Screen step="create">
      <Steps at={0} /><Title>Create your account</Title><Sub>Your phone number is your sign-in name.</Sub>
      <PhoneBox digits={digits} onChange={setDigits} />
      <View style={{ gap: 4 }}><T size={12} bold color={C.muted} style={{ letterSpacing: 0.7, textTransform: 'uppercase' }}>Your name</T><TextInput accessibilityLabel="Your name" value={name} onChangeText={setName} placeholder={owner ? 'Shop name' : 'Name'} placeholderTextColor="#A5A8B3" style={{ borderWidth: 1.5, borderColor: '#E3E3E8', borderRadius: 16, backgroundColor: C.soft, paddingHorizontal: 14, paddingVertical: 12, fontSize: 18, fontFamily: F.regular, color: C.ink }} /></View>
      <Err text={error} />
      <Cta label="Continue" disabled={!full || !name.trim()} onPress={() => { Keyboard.dismiss(); go('newpin'); }} />
      <Link lead="Already have one?" label="Sign in" onPress={() => go('welcome')} />
    </Screen>
  );
  if (step === 'newpin') return (
    <Screen step="newpin">
      <Steps at={1} /><Title>{first ? 'Repeat the PIN' : 'Create a PIN'}</Title><Sub>6 digits. You will use it to sign in on a new phone.</Sub>
      <Err text={busy ? 'Please wait...' : error} />
      <PinPad value={pin} onChange={(v) => {
        setPin(v);
        if (!validPin(v)) return;
        if (!first) { setFirst(v); setPin(''); setError(''); return; }
        if (v !== first) { setFirst(''); setPin(''); setError('The PINs did not match. Try again.'); return; }
        run(async () => { await signUp(full, v); await afterAuth(owner ? 'create' : 'join'); });
      }} />
    </Screen>
  );
  if (step === 'join') return (
    <Screen step="join">
      <Title>Join your shop</Title><Sub>Ask the owner for the shop code. No account is needed.</Sub>
      <TextInput accessibilityLabel="Shop code" value={code} onChangeText={(t) => setCode(cleanCode(t))} autoCapitalize="characters" autoCorrect={false} maxLength={6} placeholder="AB7K29" placeholderTextColor="#C9C9D0" style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: 18, backgroundColor: C.soft, paddingVertical: 14, textAlign: 'center', fontSize: 28, letterSpacing: 6, fontFamily: F.bold, color: C.ink }} />
      <View style={{ gap: 4 }}><T size={12} bold color={C.muted} style={{ letterSpacing: 0.7, textTransform: 'uppercase' }}>Your name</T><TextInput accessibilityLabel="Your name" value={name} onChangeText={setName} placeholder="Name" placeholderTextColor="#B8B8C0" style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: 16, backgroundColor: C.soft, paddingVertical: 12, paddingHorizontal: 14, fontSize: 17, color: C.ink, fontFamily: F.regular }} /></View>
      <View style={{ gap: 4 }}><T size={12} bold color={C.muted} style={{ letterSpacing: 0.7, textTransform: 'uppercase' }}>Branch name</T><TextInput accessibilityLabel="Branch name" value={branch} onChangeText={setBranch} placeholder="Bole" placeholderTextColor="#B8B8C0" style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: 16, backgroundColor: C.soft, paddingVertical: 12, paddingHorizontal: 14, fontSize: 17, color: C.ink, fontFamily: F.regular }} /></View>
      <Err text={busy ? 'Please wait...' : error} />
      <Cta orange label="Start" disabled={busy || code.length < 6 || !branch.trim() || !name.trim()} onPress={() => run(async () => { Keyboard.dismiss(); await joinNow(code, branch, name); })} />
    </Screen>
  );
  if (step === 'ready') return (
    <Screen step="ready">
      <Title>Your shop is ready</Title><Sub>Give this code to each branch worker.</Sub>
      <View style={{ borderWidth: 1.5, borderColor: '#E3E3E8', borderRadius: 18, backgroundColor: C.soft, padding: 16, alignItems: 'center', gap: 6 }}><T size={13} color={C.muted}>Shop code</T><T size={34} bold style={{ letterSpacing: 5 }}>{made || getMeta('shop') || ''}</T></View>
      <Pressable accessibilityRole="button" onPress={() => Share.share({ message: `Join my shop in Abeba Hisab. Shop code: ${made || getMeta('shop')}` })} style={{ borderWidth: 1.5, borderColor: '#E3E3E8', borderRadius: 26, paddingVertical: 14, alignItems: 'center' }}><T bold>Share code</T></Pressable>
      <Cta label="Open" onPress={onOwnerReady} />
    </Screen>
  );
  return (
    <Screen step="waiting">
      <Waiting status={status} branch={getMeta('branchName') || branch} onBack={() => { signOut(); go('welcome'); }} onSkip={() => setMeta('skipAuth', '1')} />
    </Screen>
  );
}
