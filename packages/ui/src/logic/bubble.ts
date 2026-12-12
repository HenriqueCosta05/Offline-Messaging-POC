export type Direction = 'incoming' | 'outgoing';
export type GroupPosition = 'single' | 'first' | 'middle' | 'last';
export type BubbleCorners = {
  borderTopLeftRadius: number;
  borderTopRightRadius: number;
  borderBottomLeftRadius: number;
  borderBottomRightRadius: number;
};

type Groupable = { senderId: string; sentAt: number };

const GROUP_WINDOW_MS = 5 * 60 * 1000;

/** Corners touching a neighbour in the same group are tight on the sender's side. */
export const bubbleCorners = (direction: Direction, position: GroupPosition, round: number, tight: number): BubbleCorners => {
  const joinedAbove = position === 'middle' || position === 'last';
  const joinedBelow = position === 'first' || position === 'middle';
  const side = (joined: boolean) => (joined ? tight : round);
  const outgoing = direction === 'outgoing';
  return {
    borderTopLeftRadius: outgoing ? round : side(joinedAbove),
    borderTopRightRadius: outgoing ? side(joinedAbove) : round,
    borderBottomLeftRadius: outgoing ? round : side(joinedBelow),
    borderBottomRightRadius: outgoing ? side(joinedBelow) : round,
  };
};

const sameGroup = (a: Groupable, b: Groupable, windowMs: number) =>
  a.senderId === b.senderId && Math.abs(b.sentAt - a.sentAt) <= windowMs;

const positionOf = (joinedAbove: boolean, joinedBelow: boolean): GroupPosition => {
  if (joinedAbove && joinedBelow) return 'middle';
  if (joinedAbove) return 'last';
  return joinedBelow ? 'first' : 'single';
};

/** Messages must be in chronological order. */
export const groupMessages = <T extends Groupable>(messages: readonly T[], windowMs = GROUP_WINDOW_MS) =>
  messages.map((message, index) => {
    const previous = messages[index - 1];
    const next = messages[index + 1];
    const joinedAbove = previous !== undefined && sameGroup(previous, message, windowMs);
    const joinedBelow = next !== undefined && sameGroup(message, next, windowMs);
    return { message, position: positionOf(joinedAbove, joinedBelow) };
  });
