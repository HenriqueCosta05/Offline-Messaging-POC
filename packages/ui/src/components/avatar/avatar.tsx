import { StyleSheet, Text, View } from 'react-native';

import { avatarColor, initials } from '../../logic/avatar';

type AvatarProps = { id: string; name: string; size?: number };

/** Decorative: the row or header that holds it carries the accessible name. */
export function Avatar({ id, name, size = 48 }: AvatarProps) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: avatarColor(id) }]}>
      <Text maxFontSizeMultiplier={1} style={[styles.initials, { fontSize: size * 0.4 }]}>
        {initials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  initials: { color: '#ffffff', fontWeight: '600' },
});
