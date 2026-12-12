import type { ColorTokens } from '../tokens/colors';

export type ButtonVariant = 'primary' | 'secondary' | 'destructive';
export type BannerKind = 'offline' | 'reconnecting' | 'mesh';
export type RailTone = 'current' | 'done' | 'todo';

export type ButtonColors = { container: string; content: string; disabled: string };

export const buttonColors = (variant: ButtonVariant, colors: ColorTokens): ButtonColors => {
  const byVariant: Record<ButtonVariant, ButtonColors> = {
    primary: { container: colors.cta, content: colors.onCta, disabled: colors.textFaint },
    secondary: { container: colors.surface, content: colors.text, disabled: colors.surface },
    destructive: { container: colors.error, content: colors.onError, disabled: colors.textFaint },
  };
  return byVariant[variant];
};

export const bannerDot = (kind: BannerKind, colors: ColorTokens): string => {
  const byKind: Record<BannerKind, string> = { offline: colors.error, reconnecting: colors.textMuted, mesh: colors.positive };
  return byKind[kind];
};

export const railTone = (dash: number, step: number): RailTone => {
  if (dash === step) return 'current';
  return dash < step ? 'done' : 'todo';
};

export const railColor = (tone: RailTone, colors: ColorTokens): string => {
  const byTone: Record<RailTone, string> = { current: colors.text, done: colors.textMuted, todo: colors.surface };
  return byTone[tone];
};
