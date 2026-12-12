import { TextInput } from 'react-native';

import { keyboardProfile } from '../../logic/keyboard';
import { MAX_FONT_SCALE } from '../../tokens/scale';
import { useTheme } from '../../tokens/theme';
import { FieldShell } from './field-shell';
import type { TextFieldProps } from './types';

const MULTILINE_MAX_HEIGHT = 120;

export function TextField({ kind = 'text', multiline = false, secure = false, ...props }: TextFieldProps) {
  const { colors, type } = useTheme();
  const profile = keyboardProfile(kind);
  return (
    <FieldShell prefix={props.prefix} error={props.error}>
      <TextInput
        autoFocus={props.autoFocus}
        accessibilityLabel={props.label}
        placeholder={props.placeholder}
        placeholderTextColor={colors.textFaint}
        keyboardType={profile.rn === 'web-search' ? 'default' : profile.rn}
        enterKeyHint={kind === 'search' ? 'search' : undefined}
        autoCapitalize={profile.autoCapitalize}
        autoCorrect={false}
        multiline={multiline}
        secureTextEntry={secure}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        onChangeText={props.onChangeText}
        onSubmitEditing={props.onSubmit}
        style={[type.body, { flex: 1, color: colors.text, maxHeight: MULTILINE_MAX_HEIGHT, paddingVertical: 10 }]}
      />
    </FieldShell>
  );
}
