export type DeliveryStatus = 'pending' | 'sent' | 'delivered' | 'failed';
type TickTone = 'muted' | 'strong' | 'error';
export type TickState = { glyph: string; tone: TickTone };

const TICKS: Record<DeliveryStatus, TickState> = {
  pending: { glyph: '◷', tone: 'muted' },
  sent: { glyph: '✓', tone: 'muted' },
  delivered: { glyph: '✓✓', tone: 'strong' },
  failed: { glyph: '!', tone: 'error' },
};

/** Shape differs per status, so colour is never the only signal. */
export const tickState = (status: DeliveryStatus): TickState => TICKS[status];
