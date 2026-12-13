import { useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';

import { canSend, outgoingText } from '../../logic/composer';
import { Button } from '../button/button';
import { KEYBOARD_BEHAVIOR } from '../keyboard/keyboard-behavior';
import { TextField } from '../text-field/text-field';
import type { ComposerProps } from './types';

/** The field is uncontrolled natively, so a new key after each send is what clears it. */
export function Composer({ label, placeholder, sendLabel, disabled = false, onSend }: ComposerProps) {
  const [text, setText] = useState('');
  const [round, setRound] = useState(0);
  const send = () => {
    if (!canSend(text, disabled)) return;
    onSend(outgoingText(text));
    setText('');
    setRound((value) => value + 1);
  };
  return (
    <KeyboardAvoidingView behavior={KEYBOARD_BEHAVIOR}>
      <View style={styles.bar}>
        <View style={styles.field}>
          <TextField key={round} multiline autoFocus={round > 0} label={label} placeholder={placeholder} onChangeText={setText} />
        </View>
        <Button compact label={sendLabel} disabled={!canSend(text, disabled)} onPress={send} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  field: { flex: 1 },
});
