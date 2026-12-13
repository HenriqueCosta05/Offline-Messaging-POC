import { View } from 'react-native';

import { RowText, rowLayout } from '../row-text/row-text';
import { ToggleSwitch } from './toggle-switch';
import type { ToggleRowProps } from './types';

/** Text on the left, the platform's own switch on the right. */
export function ToggleRow({ description, ...switchProps }: ToggleRowProps) {
  return (
    <View style={rowLayout.row}>
      <RowText title={switchProps.title} description={description} />
      <ToggleSwitch {...switchProps} />
    </View>
  );
}
