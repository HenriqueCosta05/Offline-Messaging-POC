import { fireEvent, render, screen } from '@testing-library/react';
import { View } from 'react-native';
import { describe, expect, it, vi } from 'vitest';

import { Avatar } from './avatar/avatar';
import { Badge } from './badge/badge';
import { Button } from './button/button';
import { Composer } from './composer/composer';
import { ConnectionBanner } from './connection-banner/connection-banner';
import { ConversationRow } from './conversation-row/conversation-row';
import { DeliveryTicks } from './delivery-ticks/delivery-ticks';
import { EncryptionBadge } from './encryption-badge/encryption-badge';
import { EmptyState } from './empty-state/empty-state';
import { MessageBubble } from './message-bubble/message-bubble';
import { PermissionRow } from './permission-row/permission-row';
import { RecoveryKeyCard } from './recovery-key-card/recovery-key-card';
import { ScreenHeader } from './screen-header/screen-header';
import { ScreenHeader as AndroidHeader } from './screen-header/screen-header.android';
import { ScreenHeader as IosHeader } from './screen-header/screen-header.ios';
import { SearchField } from './search-field/search-field';
import { SecurityBanner } from './security-banner/security-banner';
import { StepFrame } from './step-frame/step-frame';
import { StepRail } from './step-rail/step-rail';
import { TextField } from './text-field/text-field';
import { ToggleRow } from './toggle-row/toggle-row';
import { UndecryptableBubble } from './undecryptable-bubble/undecryptable-bubble';
import { KEYBOARD_BEHAVIOR } from './keyboard/keyboard-behavior';
import { KEYBOARD_BEHAVIOR as IOS_BEHAVIOR } from './keyboard/keyboard-behavior.ios';

vi.mock('react-native-safe-area-context', () => ({ SafeAreaView: View }));

describe('Button', () => {
  it('is a labelled button that fires onPress', () => {
    const onPress = vi.fn();
    render(<Button label="Continuar" onPress={onPress} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(onPress).toHaveBeenCalledOnce();
  });

  it('does not fire while busy or disabled', () => {
    const onPress = vi.fn();
    const { rerender } = render(<Button label="Ir" busy onPress={onPress} />);
    fireEvent.click(screen.getByRole('button'));
    rerender(<Button label="Ir" disabled variant="secondary" compact onPress={onPress} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('TextField', () => {
  it('reports typed text, submit and shows the error', () => {
    const onChangeText = vi.fn();
    const onSubmit = vi.fn();
    render(<TextField kind="phone" label="Número" placeholder="+55" prefix="+" error="Inválido" onChangeText={onChangeText} onSubmit={onSubmit} />);
    const input = screen.getByLabelText('Número');
    fireEvent.change(input, { target: { value: '11' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChangeText).toHaveBeenCalledWith('11');
    expect(screen.getByText('Inválido')).toBeTruthy();
    expect(screen.getByText('+')).toBeTruthy();
  });

  it('renders a search kind and a multiline kind', () => {
    render(<SearchField label="Buscar" placeholder="Buscar" onChangeText={vi.fn()} />);
    expect(screen.getByLabelText('Buscar')).toBeTruthy();
    render(<TextField multiline label="Mensagem" placeholder="…" onChangeText={vi.fn()} />);
    expect(screen.getByLabelText('Mensagem').tagName).toBe('TEXTAREA');
  });
});

describe('rows', () => {
  it('PermissionRow offers the action only when actionable', () => {
    const onRequest = vi.fn();
    const props = { title: 'Bluetooth', reason: 'Para achar vizinhos', status: 'Pendente', actionLabel: 'Permitir', onRequest };
    const { rerender } = render(<PermissionRow {...props} actionable />);
    fireEvent.click(screen.getByRole('button', { name: 'Permitir' }));
    expect(onRequest).toHaveBeenCalledOnce();
    rerender(<PermissionRow {...props} actionable={false} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('ToggleRow switches value', () => {
    const onValueChange = vi.fn();
    render(<ToggleRow title="Silenciar" description="Sem avisos" value={false} onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Silenciar' }));
    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});

describe('steps', () => {
  it('StepRail exposes one label', () => {
    render(<StepRail step={2} label="Etapa 2 de 3" />);
    expect(screen.getByLabelText('Etapa 2 de 3')).toBeTruthy();
  });

  it('StepFrame shows heading, kicker and children', () => {
    render(
      <StepFrame step={1} kicker="1 de 3" railLabel="Etapa 1 de 3" title="Título" subtitle="Sub">
        <View testID="child" />
      </StepFrame>,
    );
    expect(screen.getByRole('heading', { name: 'Título' })).toBeTruthy();
    expect(screen.getByText('1 de 3')).toBeTruthy();
    expect(screen.getByTestId('child')).toBeTruthy();
  });
});

describe('avatar, badge, ticks', () => {
  it('Avatar shows initials', () => {
    render(<Avatar id="@ana:hs" name="Ana Souza" />);
    expect(screen.getByText('AS')).toBeTruthy();
  });

  it('Badge caps at 99+ and hides at zero', () => {
    const { rerender } = render(<Badge count={150} accessibilityLabel="150 não lidas" />);
    expect(screen.getByText('99+')).toBeTruthy();
    expect(screen.getByLabelText('150 não lidas')).toBeTruthy();
    rerender(<Badge count={0} />);
    expect(screen.queryByText('0')).toBeNull();
    rerender(<Badge count={3} muted />);
    expect(screen.getByLabelText('3')).toBeTruthy();
  });

  it.each([['pending', '◷'], ['sent', '✓'], ['delivered', '✓✓'], ['failed', '!']] as const)('DeliveryTicks %s', (status, glyph) => {
    render(<DeliveryTicks status={status} label={`status ${status}`} />);
    expect(screen.getByLabelText(`status ${status}`).textContent).toBe(glyph);
  });
});

describe('ConversationRow', () => {
  const base = { id: '@ana:hs', title: 'Ana', preview: 'Oi!', timeLabel: '10:32', accessibilityLabel: 'Ana, 2 não lidas', onPress: vi.fn() };

  it('shows title, preview, time, badge and presses', () => {
    render(<ConversationRow {...base} unreadCount={2} deliveryStatus="delivered" deliveryLabel="Entregue" />);
    expect(screen.getByText('Oi!')).toBeTruthy();
    expect(screen.getByText('10:32')).toBeTruthy();
    expect(screen.getByLabelText('Entregue')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ana, 2 não lidas' }));
    expect(base.onPress).toHaveBeenCalledOnce();
  });

  it('omits ticks and badge when there is nothing to show', () => {
    render(<ConversationRow {...base} muted />);
    expect(screen.queryByLabelText('Entregue')).toBeNull();
  });
});

describe('MessageBubble', () => {
  it('shows an outgoing message with ticks', () => {
    render(<MessageBubble direction="outgoing" position="first" text="Olá" timeLabel="10:00" status="sent" statusLabel="Enviada" />);
    expect(screen.getByText('Olá')).toBeTruthy();
    expect(screen.getByLabelText('Enviada')).toBeTruthy();
  });

  it('shows no ticks on incoming messages', () => {
    render(<MessageBubble direction="incoming" text="Oi" timeLabel="10:01" status="sent" statusLabel="Enviada" />);
    expect(screen.queryByLabelText('Enviada')).toBeNull();
  });

  it('offers retry on a failed message', () => {
    const onRetry = vi.fn();
    render(
      <MessageBubble direction="outgoing" text="Oi" timeLabel="10:02" status="failed" statusLabel="Falhou" failedLabel="Não enviada" retryLabel="Tentar de novo" onRetry={onRetry} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.getByText('Não enviada')).toBeTruthy();
  });
});

describe('Composer', () => {
  const type = (text: string) => fireEvent.change(screen.getByLabelText('Mensagem'), { target: { value: text } });
  const renderComposer = (onSend = vi.fn(), disabled = false) =>
    render(<Composer label="Mensagem" placeholder="Mensagem" sendLabel="Enviar" disabled={disabled} onSend={onSend} />);

  it('disables send for empty and whitespace-only text', () => {
    renderComposer();
    expect(screen.getByRole('button', { name: 'Enviar' }).getAttribute('aria-disabled')).toBe('true');
    type('   ');
    expect(screen.getByRole('button', { name: 'Enviar' }).getAttribute('aria-disabled')).toBe('true');
  });

  it('sends trimmed text once and clears the field', () => {
    const onSend = vi.fn();
    renderComposer(onSend);
    type('  oi  ');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(onSend).toHaveBeenCalledExactlyOnceWith('oi');
    expect((screen.getByLabelText('Mensagem') as HTMLTextAreaElement).value).toBe('');
    expect(screen.getByRole('button', { name: 'Enviar' }).getAttribute('aria-disabled')).toBe('true');
  });

  it('never sends while disabled', () => {
    const onSend = vi.fn();
    renderComposer(onSend, true);
    type('oi');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(onSend).not.toHaveBeenCalled();
  });
});

describe('status surfaces', () => {
  it('EmptyState renders its action only when given', () => {
    const onAction = vi.fn();
    const { rerender } = render(<EmptyState title="Sem conversas" message="Comece uma" actionLabel="Nova" onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: 'Nova' }));
    expect(onAction).toHaveBeenCalledOnce();
    rerender(<EmptyState title="Sem conversas" message="Comece uma" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it.each(['offline', 'reconnecting', 'mesh'] as const)('ConnectionBanner %s is an alert', (kind) => {
    render(<ConnectionBanner kind={kind} label={`estado ${kind}`} />);
    expect(screen.getByRole('alert').textContent).toBe(`estado ${kind}`);
  });
});

describe('ScreenHeader', () => {
  it.each([ScreenHeader, IosHeader, AndroidHeader])('shows title and trailing action', (Header) => {
    render(<Header title="Conversas" trailing={<View testID="action" />} />);
    expect(screen.getByRole('heading', { name: 'Conversas' })).toBeTruthy();
    expect(screen.getByTestId('action')).toBeTruthy();
  });
});

describe('keyboard behavior', () => {
  it('pads on iOS and resizes elsewhere', () => {
    expect(IOS_BEHAVIOR).toBe('padding');
    expect(KEYBOARD_BEHAVIOR).toBe('height');
  });
});

describe('encryption components', () => {
  it('EncryptionBadge exposes its label to assistive tech', () => {
    render(<EncryptionBadge kind="unverified" label="Encrypted, device not verified" />);
    expect(screen.getByLabelText('Encrypted, device not verified')).toBeTruthy();
  });

  it('UndecryptableBubble shows the hint and fires the action', () => {
    const onAction = vi.fn();
    const { rerender } = render(<UndecryptableBubble text="Can't read" hint="Keys missing" timeLabel="10:00" actionLabel="Open security" onAction={onAction} />);
    expect(screen.getByText('Keys missing')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open security' }));
    expect(onAction).toHaveBeenCalledOnce();
    rerender(<UndecryptableBubble text="Can't read" hint="Keys missing" timeLabel="10:00" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('RecoveryKeyCard groups the key, copies and confirms', () => {
    const [onCopy, onConfirm] = [vi.fn(), vi.fn()];
    const props = { title: 'Key', warning: 'Save it', clipboardNote: 'Apps can read it', keyLabel: 'Recovery key', recoveryKey: 'EsTc7yQqPcoP', copyLabel: 'Copy', copiedLabel: 'Copied', confirmLabel: 'Saved it', onCopy, onConfirm };
    const { rerender } = render(<RecoveryKeyCard {...props} copied={false} />);
    expect(screen.getByText('EsTc 7yQq PcoP')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    fireEvent.click(screen.getByRole('button', { name: 'Saved it' }));
    expect([onCopy.mock.calls.length, onConfirm.mock.calls.length]).toEqual([1, 1]);
    rerender(<RecoveryKeyCard {...props} copied />);
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
  });

  it('SecurityBanner fires action and dismiss', () => {
    const [onAction, onDismiss] = [vi.fn(), vi.fn()];
    render(<SecurityBanner message="Backup is off" actionLabel="Set up" dismissLabel="Not now" onAction={onAction} onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole('button', { name: 'Set up' }));
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect([onAction.mock.calls.length, onDismiss.mock.calls.length]).toEqual([1, 1]);
  });
});
