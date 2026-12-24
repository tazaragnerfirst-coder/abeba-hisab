import { useEffect, useState, useSyncExternalStore } from 'react';
import { Image, View } from 'react-native';
import { T } from './ui';
import { isUpdating, watchUpdating } from './update';
import { W } from './wallet';

/** Covers the whole screen while a new version is being installed; the app restarts underneath it. */
export default function UpdatingSplash() {
  const on = useSyncExternalStore(watchUpdating, isUpdating);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setStep((n) => n + 1), 450);
    return () => clearInterval(id);
  }, [on]);
  if (!on) return null;
  return (
    <View accessibilityViewIsModal accessibilityLabel="Updating" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, elevation: 100, backgroundColor: W.dark, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
      <Image source={require('../assets/icon.png')} style={{ width: 96, height: 96, borderRadius: 24 }} />
      <T size={18} bold color="#FFFFFF">Updating</T>
      <View style={{ flexDirection: 'row', gap: 6 }}>{[0, 1, 2].map((k) => <View key={k} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFFFFF', opacity: step % 3 === k ? 1 : 0.3 }} />)}</View>
    </View>
  );
}
