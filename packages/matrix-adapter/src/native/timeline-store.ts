import type { NativeEvent } from './sdk';

type Slot = NativeEvent | null;

/** The timeline diffs of the Rust SDK, in plain data. A null item is a virtual one (day divider, read marker) that still holds an index. */
export type TimelineOp =
  | { kind: 'append'; items: Slot[] }
  | { kind: 'reset'; items: Slot[] }
  | { kind: 'clear' }
  | { kind: 'popFront' }
  | { kind: 'popBack' }
  | { kind: 'pushFront'; item: Slot }
  | { kind: 'pushBack'; item: Slot }
  | { kind: 'insert'; index: number; item: Slot }
  | { kind: 'set'; index: number; item: Slot }
  | { kind: 'remove'; index: number }
  | { kind: 'truncate'; length: number };

type Own = (item: Slot) => Slot;
type Step<K extends TimelineOp['kind']> = (slots: Slot[], op: Extract<TimelineOp, { kind: K }>, own: Own) => Slot[];

const STEPS: { [K in TimelineOp['kind']]: Step<K> } = {
  append: (slots, op, own) => [...slots, ...op.items.map(own)],
  reset: (_slots, op, own) => op.items.map(own),
  clear: () => [],
  popFront: (slots) => slots.slice(1),
  popBack: (slots) => slots.slice(0, -1),
  pushFront: (slots, op, own) => [own(op.item), ...slots],
  pushBack: (slots, op, own) => [...slots, own(op.item)],
  insert: (slots, op, own) => slots.toSpliced(op.index, 0, own(op.item)),
  set: (slots, op, own) => slots.toSpliced(op.index, 1, own(op.item)),
  remove: (slots, op) => slots.toSpliced(op.index, 1),
  truncate: (slots, op) => slots.slice(0, op.length),
};

/** Applies diffs in order and keeps the clientId of our own sends across the local-to-synced swap. */
export class TimelineStore {
  private slots: Slot[] = [];
  private readonly claimed = new Map<string, string>();
  private readonly pending: string[] = [];

  /** The next local echo that appears belongs to this clientId. Calls queue up in send order. */
  expectLocal(clientId: string) {
    this.pending.push(clientId);
  }

  /** The send failed before a local echo appeared, so nothing will claim this clientId. */
  cancelExpect(clientId: string) {
    const index = this.pending.indexOf(clientId);
    if (index >= 0) this.pending.splice(index, 1);
  }

  apply(ops: TimelineOp[]) {
    const own: Own = (item) => this.own(item);
    for (const op of ops) this.slots = (STEPS[op.kind] as Step<typeof op.kind>)(this.slots, op as never, own);
  }

  /** Oldest first, one entry per uniqueId, virtual items left out. */
  events(): NativeEvent[] {
    const seen = new Set<string>();
    return this.slots.filter((slot): slot is NativeEvent => {
      if (!slot || seen.has(slot.uniqueId)) return false;
      seen.add(slot.uniqueId);
      return true;
    });
  }

  /** Claimed ids stick; a new local echo takes the oldest pending clientId. */
  private own(item: Slot): Slot {
    if (!item) return null;
    const known = this.claimed.get(item.uniqueId);
    if (known) return { ...item, clientId: known };
    if (item.eventId !== null || this.pending.length === 0) return item;
    const clientId = this.pending.shift() as string;
    this.claimed.set(item.uniqueId, clientId);
    return { ...item, clientId };
  }
}
