import { Host, SecureField, TextField as SwiftTextField } from '@expo/ui/swift-ui';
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

type InputProps = TextFieldProps & { profile: ReturnType<typeof keyboardProfile> };

function SecureInput(props: TextFieldProps) {
  const { colors } = useTheme();
  const submit = props.onSubmit ? [onSubmit(props.onSubmit)] : [];
  return (
    <SecureField
      autoFocus={props.autoFocus}
      placeholder={props.placeholder}
      onTextChange={props.onChangeText}
      modifiers={[foregroundStyle(colors.text), accessibilityLabel(props.label), textContentType('password'), ...submit]}
    />
  );
}

function PlainInput({ profile, multiline = false, ...props }: InputProps) {
  const { colors } = useTheme();
  const content = profile.swiftContent ? [textContentType(profile.swiftContent)] : [];
  const submit = props.onSubmit ? [onSubmit(props.onSubmit)] : [];
  return (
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
  );
}

export function TextField({ kind = 'text', secure = false, ...props }: TextFieldProps) {
  const { scheme } = useTheme();
  return (
    <FieldShell prefix={props.prefix} error={props.error}>
      <Host matchContents={{ vertical: true }} colorScheme={scheme} style={{ flex: 1 }}>
        {secure ? <SecureInput {...props} /> : <PlainInput {...props} profile={keyboardProfile(kind)} />}
      </Host>
    </FieldShell>
  );
}
