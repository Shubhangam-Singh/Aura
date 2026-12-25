import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import type { IconName } from '@aura/shared';
import { Icon } from './Icon';
import { T } from './Text';
import { color, radius, space, touch } from './theme';

/** A group of rows with a heading, on one card. */
export function Section({ title, children }: { title?: string; children: ReactNode }) {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={{ gap: space.sm }}>
      {title ? <T variant="small" accessibilityRole="header" style={styles.title}>{title}</T> : null}
      <View style={styles.card}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? <View style={styles.line} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

type RowProps = {
  icon?: IconName;
  label: string;
  /** A second line under the label. */
  detail?: string;
  /** The current setting, on the right. */
  value?: string;
  danger?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  /** Anything else on the right, in place of the arrow. */
  right?: ReactNode;
  /** Makes the whole row one switch. */
  on?: boolean;
  accessibilityLabel?: string;
};

export function Row({ icon, label, detail, value, danger, onPress, disabled, right, on, accessibilityLabel }: RowProps) {
  const isSwitch = on !== undefined;
  const tint = danger ? color.danger : color.bone;
  const inside = (
    <>
      {icon ? <Icon name={icon} size={20} tint={danger ? color.danger : color.muted} /> : null}
      <View style={{ flex: 1 }}>
        <T variant="strong" style={{ color: tint }}>{label}</T>
        {detail ? <T variant="small">{detail}</T> : null}
      </View>
      {value ? <T variant="small" style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T> : null}
      {right}
      {isSwitch ? (
        <View pointerEvents="none">
          <Switch value={on} disabled={disabled} trackColor={{ false: color.edge, true: color.marigold }} thumbColor={color.bone} aria-hidden importantForAccessibility="no" />
        </View>
      ) : onPress && !right ? (
        <Icon name="next" size={18} tint={color.muted} />
      ) : null}
    </>
  );
  if (!onPress) return <View style={styles.row}>{inside}</View>;
  return (
    <Pressable accessibilityRole={isSwitch ? 'switch' : 'button'} accessibilityLabel={accessibilityLabel ?? [label, value, detail].filter(Boolean).join('. ')}
      accessibilityState={isSwitch ? { checked: on, disabled: !!disabled } : { disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.raised }, disabled && { opacity: 0.45 }]}>
      {inside}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { paddingLeft: space.xs },
  card: { backgroundColor: color.surface, borderRadius: radius.md, overflow: 'hidden' },
  line: { height: 1, backgroundColor: color.line, marginLeft: space.lg },
  row: { minHeight: touch + 8, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
});
