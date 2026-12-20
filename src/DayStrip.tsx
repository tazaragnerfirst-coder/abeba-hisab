import type React from 'react';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, View } from 'react-native';
import { MONTHS, dayAt, ethDate } from './logic';
import { C, F } from './ui';

const DAYS = 14; // how far back a sale can be recorded
const W = 66; // width of one day
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const full = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** A strip of the last 14 days. The chosen day sits in a soft card that slides along; the big title follows it. `ago` is 0 for today. */
export default function DayStrip({ ago, onPick }: { ago: number; onPick: (ago: number) => void }) {
  const days = Array.from({ length: DAYS }, (_, i) => { const d = DAYS - 1 - i; const at = dayAt(d); return { d, at, e: ethDate(at), wd: new Date(at).getDay() }; });
  const index = DAYS - 1 - ago;
  const slide = useRef(new Animated.Value(index)).current;
  const title = useRef(new Animated.Value(1)).current;
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const first = useRef(true);
  useEffect(() => {
    Animated.spring(slide, { toValue: index, useNativeDriver: false, stiffness: 220, damping: 22, mass: 0.9 }).start();
    if (first.current) { first.current = false; return; }
    title.setValue(0);
    Animated.timing(title, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [index, slide, title]);
  const shown = days[index];
  const name = ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : full[shown.wd];
  const shade = (i: number, on: string, off: string) => slide.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [off, on, off], extrapolate: 'clamp' });
  return (
    <View style={{ backgroundColor: C.card, borderRadius: 28, paddingTop: 18, paddingBottom: 12, gap: 14, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 2 }, elevation: 1 }}>
      <Animated.Text style={{ fontFamily: F.bold, fontSize: 38, color: C.ink, paddingHorizontal: 20, opacity: title, transform: [{ translateY: title.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>{name}</Animated.Text>
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12 }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
        <View style={{ flexDirection: 'row' }}>
          <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, width: W, borderRadius: 18, backgroundColor: C.soft, borderWidth: 1, borderColor: C.line, transform: [{ translateX: slide.interpolate({ inputRange: [0, DAYS - 1], outputRange: [0, W * (DAYS - 1)] }) }] }} />
          {days.map((x, i) => (
            <Pressable key={x.d} accessibilityRole="button" accessibilityLabel={`${MONTHS[x.e.month - 1]} ${x.e.day}`} onPress={() => onPick(x.d)} style={{ width: W, alignItems: 'center', paddingVertical: 10, gap: 2 }}>
              <Animated.Text style={{ fontFamily: F.regular, fontSize: 11, color: shade(i, C.ink, C.muted) }} numberOfLines={1}>{MONTHS[x.e.month - 1].toUpperCase()}</Animated.Text>
              <Animated.Text style={{ fontFamily: F.bold, fontSize: 20, color: shade(i, C.ink, C.muted) }}>{x.e.day}</Animated.Text>
              <Animated.Text style={{ fontFamily: F.regular, fontSize: 12, color: shade(i, C.orangeText, C.muted) }}>{WEEK[x.wd].toUpperCase()}</Animated.Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
