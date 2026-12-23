import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Svg, { Path, Line, Circle, Rect } from 'react-native-svg';
import { colors, spacing } from '../theme';

/**
 * Header untuk layar kontroler: tombol kembali, judul, aksi opsional, indikator koneksi.
 */
export default function LayoutHeader({
  title,
  subtitle,
  status,
  onBack,
  onOpenCalibration,
  onEditLayout,
}) {
  const connected = status === 'connected';
  return (
    <View style={styles.row}>
      <Pressable style={styles.back} onPress={onBack} hitSlop={10}>
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <Path
            d="M15 5 L8 12 L15 19"
            stroke={colors.text}
            strokeWidth={2.2}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Pressable>
      <View style={styles.center}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      <View style={styles.right}>
        {onEditLayout ? (
          <Pressable
            style={styles.iconBtn}
            onPress={onEditLayout}
            hitSlop={8}
            accessibilityLabel="Atur Layout">
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Rect
                x={3.5}
                y={4}
                width={7}
                height={7}
                rx={1.5}
                stroke={colors.amber}
                strokeWidth={1.9}
                fill="none"
              />
              <Rect
                x={13.5}
                y={4}
                width={7}
                height={5}
                rx={1.5}
                stroke={colors.amber}
                strokeWidth={1.9}
                fill="none"
              />
              <Rect
                x={13.5}
                y={12}
                width={7}
                height={8}
                rx={1.5}
                stroke={colors.amber}
                strokeWidth={1.9}
                fill="none"
              />
              <Rect
                x={3.5}
                y={14}
                width={7}
                height={6}
                rx={1.5}
                stroke={colors.amber}
                strokeWidth={1.9}
                fill="none"
              />
            </Svg>
          </Pressable>
        ) : null}
        {onOpenCalibration ? (
          <Pressable
            style={styles.iconBtn}
            onPress={onOpenCalibration}
            hitSlop={8}
            accessibilityLabel="Kalibrasi">
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Line
                x1={4}
                y1={6}
                x2={20}
                y2={6}
                stroke={colors.accent}
                strokeWidth={2}
                strokeLinecap="round"
              />
              <Circle cx={9} cy={6} r={2.5} fill={colors.accent} />
              <Line
                x1={4}
                y1={12}
                x2={20}
                y2={12}
                stroke={colors.accent}
                strokeWidth={2}
                strokeLinecap="round"
              />
              <Circle cx={15} cy={12} r={2.5} fill={colors.accent} />
              <Line
                x1={4}
                y1={18}
                x2={20}
                y2={18}
                stroke={colors.accent}
                strokeWidth={2}
                strokeLinecap="round"
              />
              <Circle cx={11} cy={18} r={2.5} fill={colors.accent} />
            </Svg>
          </Pressable>
        ) : null}
        <View style={styles.status}>
          <View
            style={[
              styles.dot,
              { backgroundColor: connected ? colors.green : colors.textDim },
            ]}
          />
          <Text style={styles.statusText}>
            {connected ? 'ONLINE' : 'OFFLINE'}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textDim,
    fontSize: 11,
    marginTop: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 68,
    justifyContent: 'flex-end',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    color: colors.textDim,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
});
