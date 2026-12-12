export const canSend = (text: string, disabled = false): boolean => !disabled && text.trim().length > 0;

export const outgoingText = (text: string): string => text.trim();
