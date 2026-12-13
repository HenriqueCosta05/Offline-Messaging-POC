import { typography } from '../../tokens/scale';
import { HeaderView } from './header-view';
import type { ScreenHeaderProps } from './types';

/** iOS large title: big, bold, left-aligned. */
export function ScreenHeader(props: ScreenHeaderProps) {
  return <HeaderView {...props} titleStyle={typography.largeTitle} />;
}
