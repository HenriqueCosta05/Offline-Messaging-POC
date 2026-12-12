import type { FieldKind } from '../../logic/keyboard';

export type TextFieldProps = {
  kind?: FieldKind;
  label: string;
  placeholder: string;
  prefix?: string;
  error?: string | null;
  multiline?: boolean;
  secure?: boolean;
  autoFocus?: boolean;
  onChangeText: (text: string) => void;
  onSubmit?: () => void;
};
