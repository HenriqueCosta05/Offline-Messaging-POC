import { typography } from '../../tokens/scale';
import { HeaderView } from './header-view';
import type { ScreenHeaderProps } from './types';

export function ScreenHeader(props: ScreenHeaderProps) {
  return <HeaderView {...props} titleStyle={typography.title} />;
}
