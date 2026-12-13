import type { ReactNode } from 'react';

type StubProps = { children?: ReactNode } & Record<string, unknown>;

const latest = new Map<string, StubProps>();

/** Renders a native Expo UI component as a div and remembers its latest raw props. */
export const nativeStub = (name: string) => {
  const Stub = ({ children, ...props }: StubProps) => {
    latest.set(name, props);
    return <div data-native={name}>{children}</div>;
  };
  Stub.displayName = name;
  return Stub;
};

export const modifier = (name: string) => (...args: unknown[]) => ({ $type: name, args });

export const propsOf = (name: string): StubProps => latest.get(name) ?? {};

export const modifierNames = (name: string): string[] =>
  ((propsOf(name).modifiers ?? []) as { $type: string }[]).map((item) => item.$type);
