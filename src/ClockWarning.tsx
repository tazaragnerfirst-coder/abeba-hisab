import { View } from 'react-native';
import { useData } from './db';
import { clockOff } from './sync';
import { T } from './ui';

/** Shown when the phone's date is far from the real one; its sales would not reach the others. */
export default function ClockWarning() {
  useData();
  if (!clockOff()) return null;
  return (
    <View style={{ backgroundColor: '#FDEBD3', borderRadius: 18, padding: 14 }}>
      <T bold size={14} color="#7A4300">This phone's date looks wrong</T>
      <T size={13} color="#7A4300">Set date and time to automatic in the phone's settings, so your sales reach the others.</T>
    </View>
  );
}
