import { TextField } from '../text-field/text-field';

type SearchFieldProps = { label: string; placeholder: string; onChangeText: (text: string) => void; onSubmit?: () => void };

export function SearchField(props: SearchFieldProps) {
  return <TextField kind="search" {...props} />;
}
