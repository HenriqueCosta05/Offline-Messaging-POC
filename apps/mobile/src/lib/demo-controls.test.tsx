// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';

import { DemoControlsProvider, useDemoControls } from '@/lib/demo-controls';

it('exposes the controls, or null without a demo backend', () => {
  const controls = { setConnection: vi.fn(), failNextSend: vi.fn() };
  const wrap = (value: typeof controls | null) =>
    function Wrapper({ children }: { children?: ReactNode }) {
      return <DemoControlsProvider controls={value}>{children}</DemoControlsProvider>;
    };
  expect(renderHook(() => useDemoControls(), { wrapper: wrap(controls) }).result.current).toBe(controls);
  expect(renderHook(() => useDemoControls(), { wrapper: wrap(null) }).result.current).toBeNull();
});
