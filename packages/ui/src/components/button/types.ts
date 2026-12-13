import type { ButtonVariant } from '../../logic/palette';

export type ButtonProps = {
  label: string;
  variant?: ButtonVariant;
  busy?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onPress: () => void;
};
