// @vitest-environment jsdom
import { useConversations } from '@offline/state';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OnboardingFlow } from '@offline/messaging-domain';
import { FakeMessagingPort, fakeOnboardingPorts, SESSION } from '@offline/messaging-domain/testing';
import type { MessagingServices } from '@/adapters/create-messaging';
import { AccountState } from '@/lib/account-state';
import { OnboardingProvider, useOnboardingFlow } from '@/state/onboarding-provider';
import { useOnboarding } from '@/state/use-onboarding';

let flow: OnboardingFlow;
let ports: ReturnType<typeof fakeOnboardingPorts>;

const wrapper = ({ children }: { children: ReactNode }) => (
  <OnboardingProvider flow={flow}>{children}</OnboardingProvider>
);

beforeEach(() => {
  ports = fakeOnboardingPorts();
  flow = new OnboardingFlow(ports, 'fake.local');
});

describe('OnboardingProvider', () => {
  it('boots the flow and re-renders on every change', async () => {
    const { result } = renderHook(() => useOnboarding(), { wrapper });
    await waitFor(() => expect(result.current.step).toBe('welcome'));
    act(() => flow.start());
    expect(result.current.step).toBe('server');
    await act(() => flow.chooseServer('fake.local'));
    expect(result.current.step).toBe('signin');
    expect(result.current.server?.name).toBe('fake.local');
  });

  it('hands the flow to the screens', () => {
    const { result } = renderHook(() => useOnboardingFlow(), { wrapper });
    expect(result.current).toBe(flow);
  });

  it('requires the provider', () => {
    expect(() => renderHook(() => useOnboardingFlow())).toThrow('inside <OnboardingProvider>');
  });
});

describe('sign out resets the account-keyed state', () => {
  const created: MessagingServices[] = [];
  const create = (userId: string): MessagingServices => {
    const services: MessagingServices = { messaging: new FakeMessagingPort(userId), security: null, keysPersist: true, notice: null, demo: null, dispose: vi.fn() };
    created.push(services);
    return services;
  };

  function Conversations() {
    return <p>{`chats:${useConversations().data?.length ?? 'loading'}`}</p>;
  }

  function Chats() {
    return useOnboarding().userId ? <Conversations /> : <p>signed-out</p>;
  }

  it('drops the cache and disposes the services when the flow signs out', async () => {
    ports.store.account = { session: SESSION, onboarded: true };
    function Signed() {
      const { userId } = useOnboarding();
      return (
        <AccountState userId={userId} create={create}>
          <Chats />
        </AccountState>
      );
    }
    render(
      <OnboardingProvider flow={flow}>
        <Signed />
      </OnboardingProvider>,
    );
    await waitFor(() => expect(screen.getByText(/^chats:\d+$/)).toBeTruthy());

    await act(() => flow.signOut());

    expect(screen.getByText('signed-out')).toBeTruthy();
    expect(created[0].dispose).toHaveBeenCalled();
    expect(ports.store.account).toBeNull();
    expect(ports.auth.signedOut).toEqual([SESSION]);
  });
});
