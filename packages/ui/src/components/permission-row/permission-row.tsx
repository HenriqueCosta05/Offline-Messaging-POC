import { View } from 'react-native';

import { Button } from '../button/button';
import { RowText, rowLayout } from '../row-text/row-text';
import type { PermissionRowProps } from './types';

export function PermissionRow({ title, reason, status, actionLabel, actionable, onRequest }: PermissionRowProps) {
  return (
    <View style={rowLayout.row}>
      <RowText title={title} description={reason} status={status} />
      {actionable ? <Button compact variant="secondary" label={actionLabel} onPress={onRequest} /> : null}
    </View>
  );
}
