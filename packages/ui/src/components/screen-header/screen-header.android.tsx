import { typography } from '../../tokens/scale';
import { HeaderView } from './header-view';
import type { ScreenHeaderProps } from './types';

/** Material top app bar: medium-weight title. */
export function ScreenHeader(props: ScreenHeaderProps) {
  return <HeaderView {...props} titleStyle={{ ...typography.title, fontWeight: '500' }} />;
}
