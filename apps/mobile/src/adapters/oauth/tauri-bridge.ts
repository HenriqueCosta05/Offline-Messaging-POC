/** What the Tauri shell offers the webview (apps/desktop: `open_external` command, `oauth-redirect` event). */
export type TauriBridge = {
  openExternal(url: string): Promise<void>;
  /** Resolves once the listener is registered; the result stops listening. */
  onRedirect(handler: (url: string) => void): Promise<() => void>;
};

type TauriGlobal = {
  core?: { invoke?: (command: string, args?: object) => Promise<unknown> };
  event?: { listen?: (name: string, handler: (event: { payload: unknown }) => void) => Promise<() => void> };
};

const REDIRECT_EVENT = 'oauth-redirect';

/** Feature detection: `__TAURI__` exists only inside the Tauri webview (`withGlobalTauri`). */
export function detectTauri(scope: object = globalThis): TauriBridge | null {
  const { core, event } = (scope as { __TAURI__?: TauriGlobal }).__TAURI__ ?? {};
  const { invoke } = core ?? {};
  const { listen } = event ?? {};
  if (!invoke || !listen) return null;
  return {
    openExternal: async (url) => {
      await invoke('open_external', { url });
    },
    onRedirect: (handler) => listen(REDIRECT_EVENT, ({ payload }) => typeof payload === 'string' && handler(payload)),
  };
}
