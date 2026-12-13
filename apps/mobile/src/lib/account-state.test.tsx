// @vitest-environment jsdom
import { useConversations, useDraftText, useSecurityStatus } from '@offline/state';
import { FakeMessagingPort } from '@offline/messaging-domain/testing';
import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { MessagingServices } from '@/adapters/create-messaging';
import { AccountState } from '@/lib/account-state';
import { useDemoControls } from '@/lib/demo-controls';
import { useServicesInfo } from '@/lib/services-info';

const createServices = (userId: string): MessagingServices => {
  const port = new FakeMessagingPort(userId);
  const original = port.listConversations.bind(port);
  port.listConversations = async () => (await original()).map((c) => ({ ...c, title: `${c.title} of ${userId}` }));
  return { messaging: port, security: null, keysPersist: true, notice: null, demo: null, dispose: vi.fn() };
};

type Seen = { chats: ReturnType<typeof useConversations>; draft: ReturnType<typeof useDraftText>; demo: ReturnType<typeof useDemoControls> };

function setup(userId: string | null, make = createServices) {
  const seen = { current: null as Seen | null };
  function Probe() {
    seen.current = { chats: useConversations(), draft: useDraftText('conv-ana'), demo: useDemoControls() };
    return null;
  }
  const view = (id: string | null) => (
    <AccountState userId={id} create={make}>
      <Probe />
    </AccountState>
  );
  const { rerender } = render(view(userId));
  return { seen, signInAs: (id: string | null) => rerender(view(id)) };
}

describe('AccountState', () => {
  it('resets the cache and drafts when a different account signs in', async () => {
    const { seen, signInAs } = setup('@ana:hq.local');
    await waitFor(() => expect(seen.current?.chats.data?.[0].title).toContain('@ana'));
    act(() => seen.current?.draft[1]('rascunho'));
    expect(seen.current?.draft[0]).toBe('rascunho');

    signInAs('@bia:hq.local');
    expect(seen.current?.chats.data).toBeUndefined();
    expect(seen.current?.draft[0]).toBe('');
    await waitFor(() => expect(seen.current?.chats.data?.[0].title).toContain('@bia'));
  });

  it('keeps the cache while the same account re-renders', async () => {
    const { seen, signInAs } = setup('@ana:hq.local');
    await waitFor(() => expect(seen.current?.chats.data).toBeDefined());
    signInAs('@ana:hq.local');
    expect(seen.current?.chats.data).toBeDefined();
  });

  it('disposes the previous account services', () => {
    const created: MessagingServices[] = [];
    const { signInAs } = setup('@ana:hq.local', (id) => {
      const services = createServices(id);
      created.push(services);
      return services;
    });
    signInAs('@bia:hq.local');
    expect(created[0].dispose).toHaveBeenCalled();
  });

  it('renders children without state while signed out', () => {
    const create = vi.fn(createServices);
    render(
      <AccountState userId={null} create={create}>
        <p>login</p>
      </AccountState>,
    );
    expect(screen.getByText('login')).toBeTruthy();
    expect(create).not.toHaveBeenCalled();
  });

  it('hands the screens the backend facts and the security port to the state tree', async () => {
    const security = { getStatus: async () => ({ encryptionReady: true, deviceVerified: true, backupEnabled: true }), enableBackup: vi.fn(), restoreFromRecoveryKey: vi.fn() };
    const make = (id: string): MessagingServices => ({ ...createServices(id), security, keysPersist: false, notice: 'encrypted_unavailable' });
    const seen = { info: null as ReturnType<typeof useServicesInfo> | null, status: undefined as unknown };
    function Probe() {
      seen.info = useServicesInfo();
      seen.status = useSecurityStatus().data;
      return null;
    }
    render(
      <AccountState userId="@ana:hq.local" create={make}>
        <Probe />
      </AccountState>,
    );
    expect(seen.info).toMatchObject({ keysPersist: false, notice: 'encrypted_unavailable' });
    await waitFor(() => expect(seen.status).toMatchObject({ backupEnabled: true }));
  });
});
