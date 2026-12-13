export type ToggleSwitchProps = {
  title: string;
  value: boolean;
  disabled?: boolean;
  onValueChange: (value: boolean) => void;
};

export type ToggleRowProps = ToggleSwitchProps & { description?: string };
