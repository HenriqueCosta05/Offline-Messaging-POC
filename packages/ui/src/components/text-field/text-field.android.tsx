import { Host, Text, TextField as ComposeTextField } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';

import { keyboardProfile } from '../../logic/keyboard';
import type { ColorTokens } from '../../tokens/colors';
import { useTheme } from '../../tokens/theme';
import { FieldShell } from './field-shell';
import type { TextFieldProps } from './types';

const MAX_LINES = 5;

const fieldColors = (colors: ColorTokens) => ({
  focusedContainerColor: colors.surface,
  unfocusedContainerColor: colors.surface,
  errorContainerColor: colors.surface,
  focusedTextColor: colors.text,
  unfocusedTextColor: colors.text,
  cursorColor: colors.text,
  focusedIndicatorColor: colors.text,
  unfocusedIndicatorColor: colors.accent,
  errorIndicatorColor: colors.error,
  focusedPlaceholderColor: colors.textFaint,
  unfocusedPlaceholderColor: colors.textFaint,
});

export function TextField({ kind = 'text', multiline = false, secure = false, ...props }: TextFieldProps) {
  const { colors, scheme } = useTheme();
  const profile = keyboardProfile(kind);
  return (
    <FieldShell prefix={props.prefix} error={props.error}>
      <Host matchContents={{ vertical: true }} colorScheme={scheme} style={{ flex: 1 }}>
        <ComposeTextField
          autoFocus={props.autoFocus}
          singleLine={!multiline}
          maxLines={multiline ? MAX_LINES : undefined}
          visualTransformation={secure ? 'password' : 'none'}
          isError={Boolean(props.error)}
          colors={fieldColors(colors)}
          onValueChange={props.onChangeText}
          keyboardOptions={{
            keyboardType: profile.compose,
            capitalization: profile.autoCapitalize,
            autoCorrectEnabled: false,
            imeAction: profile.composeIme,
          }}
          keyboardActions={{ onDone: props.onSubmit, onSearch: props.onSubmit }}
          modifiers={[fillMaxWidth()]}>
          <ComposeTextField.Placeholder>
            <Text>{props.placeholder}</Text>
          </ComposeTextField.Placeholder>
        </ComposeTextField>
      </Host>
    </FieldShell>
  );
}
