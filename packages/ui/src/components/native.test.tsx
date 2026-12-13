import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { modifierNames, propsOf } from '../test/native-stub';
import { Button as ComposeButton } from './button/button.android';
import { Button as SwiftButton } from './button/button.ios';
import { TextField as ComposeField } from './text-field/text-field.android';
import { TextField as SwiftField } from './text-field/text-field.ios';
import { ToggleSwitch as ComposeToggle } from './toggle-row/toggle-switch.android';
import { ToggleSwitch as SwiftToggle } from './toggle-row/toggle-switch.ios';

const field = { label: 'Número', placeholder: '+55', onChangeText: vi.fn(), onSubmit: vi.fn(), autoFocus: true };

describe('iOS variants (SwiftUI)', () => {
  it('Button forwards press, role and busy state', () => {
    const onPress = vi.fn();
    const { rerender } = render(<SwiftButton label="Excluir" variant="destructive" onPress={onPress} />);
    fireEvent.click(screen.getByText('Excluir'));
    expect(propsOf('Button')).toMatchObject({ role: 'destructive' });
    (propsOf('Button').onPress as () => void)();
    expect(onPress).toHaveBeenCalledOnce();
    expect(modifierNames('Button')).toContain('buttonStyle');
    rerender(<SwiftButton compact busy variant="secondary" label="Ir" onPress={onPress} />);
    expect(screen.queryByText('Ir')).toBeNull();
    expect(modifierNames('Button')).toContain('disabled');
    expect(propsOf('Host')).toMatchObject({ matchContents: true });
  });

  it('TextField forwards text, keyboard modifiers and multiline', () => {
    render(<SwiftField kind="phone" prefix="+" error="Inválido" multiline {...field} />);
    expect(propsOf('TextField')).toMatchObject({ placeholder: '+55', autoFocus: true, axis: 'vertical' });
    expect(modifierNames('TextField')).toEqual(expect.arrayContaining(['keyboardType', 'textContentType', 'onSubmit', 'lineLimit', 'accessibilityLabel']));
    (propsOf('TextField').onTextChange as (text: string) => void)('11');
    expect(field.onChangeText).toHaveBeenCalledWith('11');
    expect(screen.getByText('Inválido')).toBeTruthy();
  });

  it('TextField without submit or content type keeps modifiers minimal', () => {
    render(<SwiftField label="Msg" placeholder="…" onChangeText={vi.fn()} />);
    expect(modifierNames('TextField')).not.toContain('onSubmit');
    expect(propsOf('TextField').axis).toBe('horizontal');
  });

  it('ToggleSwitch forwards value and change', () => {
    const onValueChange = vi.fn();
    render(<SwiftToggle title="Silenciar" value disabled onValueChange={onValueChange} />);
    expect(propsOf('Toggle')).toMatchObject({ isOn: true });
    (propsOf('Toggle').onIsOnChange as (on: boolean) => void)(false);
    expect(onValueChange).toHaveBeenCalledWith(false);
  });
});

describe('Android variants (Jetpack Compose)', () => {
  it('Button forwards press, enabled state and colours', () => {
    const onPress = vi.fn();
    const { rerender } = render(<ComposeButton label="Continuar" onPress={onPress} />);
    fireEvent.click(screen.getByText('Continuar'));
    (propsOf('Button').onClick as () => void)();
    expect(onPress).toHaveBeenCalledOnce();
    expect(propsOf('Button')).toMatchObject({ enabled: true });
    rerender(<ComposeButton compact busy variant="secondary" label="Ir" onPress={onPress} />);
    expect(propsOf('FilledTonalButton')).toMatchObject({ enabled: false });
    expect(propsOf('Host')).toMatchObject({ matchContents: true });
  });

  it('TextField forwards keyboard options and multiline', () => {
    render(<ComposeField kind="username" error="Ocupado" multiline {...field} />);
    expect(propsOf('TextField')).toMatchObject({
      singleLine: false,
      maxLines: 5,
      isError: true,
      keyboardOptions: { keyboardType: 'ascii', capitalization: 'none', imeAction: 'done' },
    });
    (propsOf('TextField').onValueChange as (text: string) => void)('ana');
    expect(field.onChangeText).toHaveBeenCalledWith('ana');
    expect(screen.getByText('Ocupado')).toBeTruthy();
  });

  it('ToggleSwitch forwards value and change', () => {
    const onValueChange = vi.fn();
    render(<ComposeToggle title="Silenciar" value={false} onValueChange={onValueChange} />);
    expect(propsOf('Switch')).toMatchObject({ value: false, enabled: true });
    (propsOf('Switch').onCheckedChange as (on: boolean) => void)(true);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});
