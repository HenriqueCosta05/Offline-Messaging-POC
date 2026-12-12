export type ComposerProps = {
  label: string;
  placeholder: string;
  sendLabel: string;
  disabled?: boolean;
  onSend: (text: string) => void;
};
