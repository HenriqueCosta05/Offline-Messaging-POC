// Expo inlines EXPO_BASE_URL from `experiments.baseUrl` ('' at the root); keeps assets valid under a sub-path.
export function assetUrl(path: string, baseUrl: string = process.env.EXPO_BASE_URL ?? ''): string {
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}
