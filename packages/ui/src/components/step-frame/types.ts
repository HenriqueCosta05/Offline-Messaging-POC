import type { ReactNode } from 'react';

import type { Scheme } from '../../tokens/colors';

export type StepFrameProps = {
  step: number;
  total?: number;
  kicker: string;
  railLabel: string;
  title: string;
  subtitle: string;
  scheme?: Scheme;
  children: ReactNode;
};
