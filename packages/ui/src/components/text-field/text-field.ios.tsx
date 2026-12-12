import { Host, TextField as SwiftTextField } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  autocorrectionDisabled,
  foregroundStyle,
  keyboardType,
  lineLimit,
  onSubmit,
  submitLabel,
  textContentType,
  textInputAutocapitalization,
} from '@expo/ui/swift-ui/modifiers';

import { keyboardProfile } from '../../logic/keyboard';
import { useTheme } from '../../tokens/theme';
import { FieldShell } from './field-shell';
import type { TextFieldProps } from './types';

const MAX_LINES = 5;

export function TextField({ kind = 'text', multiline = false, ...props }: TextFieldProps) {
  const { colors, scheme } = useTheme();
  const profile = keyboardProfile(kind);
  const content = profile.swiftContent ? [textContentType(profile.swiftContent)] : [];
  const submit = props.onSubmit ? [onSubmit(props.onSubmit)] : [];
  return (
    <FieldShell prefix={props.prefix} error={props.error}>
      <Host matchContents={{ vertical: true }} colorScheme={scheme} style={{ flex: 1 }}>
        <SwiftTextField
          autoFocus={props.autoFocus}
          placeholder={props.placeholder}
          axis={multiline ? 'vertical' : 'horizontal'}
          onTextChange={props.onChangeText}
          modifiers={[
            keyboardType(profile.swift),
            textInputAutocapitalization(profile.swiftCapitalize),
            autocorrectionDisabled(),
            submitLabel(profile.swiftSubmit),
            foregroundStyle(colors.text),
            accessibilityLabel(props.label),
            ...(multiline ? [lineLimit(MAX_LINES)] : []),
            ...content,
            ...submit,
          ]}
        />
      </Host>
    </FieldShell>
  );
}
