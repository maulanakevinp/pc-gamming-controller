import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import LayoutHeader from '../components/LayoutHeader';
import SteeringWheel from '../components/SteeringWheel';
import VerticalSlider from '../components/VerticalSlider';
import ActionButton from '../components/ActionButton';
import Dpad from '../components/Dpad';
import TouchSurface from '../components/TouchSurface';
import { colors, spacing, radius } from '../theme';

const WHEEL_MODES = [
  { label: '270°', maxAngle: 135 },
  { label: '900°', maxAngle: 450 },
  { label: '1800°', maxAngle: 900 },
];

/**
 * Layout balap / truk (ETS2): setir multi-putaran (270°/900°/1800°),
 * pedal gas/rem, tombol gigi & handbrake.
 */
export default function RacingScreen({
  client,
  status,
  onBack,
  onOpenCalibration,
}) {
  const [maxAngle, setMaxAngle] = useState(450); // Default 900° (ETS2)
  const [autoCenter, setAutoCenter] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const { width, height } = useWindowDimensions();

  const shortSide = Math.min(width, height);
  const longSide = Math.max(width, height);
  const wheelSize = Math.round(
    Math.max(210, Math.min(300, shortSide - 116, longSide * 0.34)),
  );

  const steer = v => client.setAxis('lx', v);

  return (
    <TouchSurface style={styles.container}>
      <LayoutHeader
        title="Racing / Truck"
        subtitle={`Setir ${maxAngle * 2}° + Pedals`}
        status={status}
        onBack={onBack}
        onOpenCalibration={onOpenCalibration}
      />

      <View style={styles.body}>
        {/* Kiri: setir multi-putaran */}
        <View style={styles.left}>
          <SteeringWheel
            size={wheelSize}
            maxAngle={maxAngle}
            autoCenter={autoCenter}
            resetSignal={resetSignal}
            onChange={steer}
          />
        </View>

        {/* Tengah: pengaturan derajat putaran, auto-center & D-Pad */}
        <View style={styles.center}>
          <Text style={styles.centerLabel}>PUTARAN SETIR</Text>
          <View style={styles.modeRow}>
            {WHEEL_MODES.map(m => {
              const active = maxAngle === m.maxAngle;
              return (
                <Pressable
                  key={m.label}
                  onPress={() => setMaxAngle(m.maxAngle)}
                  style={[styles.modeChip, active && styles.modeChipActive]}>
                  <Text
                    style={[styles.modeText, active && styles.modeTextActive]}>
                    {m.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={() => setAutoCenter(prev => !prev)}
            style={[styles.toggleBtn, autoCenter && styles.toggleBtnActive]}>
            <Text
              style={[
                styles.toggleText,
                autoCenter && styles.toggleTextActive,
              ]}>
              Auto-Center: {autoCenter ? 'ON' : 'OFF'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setResetSignal(n => n + 1)}
            style={styles.centerBtn}>
            <Text style={styles.centerBtnText}>Luruskan Setir (0°)</Text>
          </Pressable>

          <View style={styles.dpadWrap}>
            <Dpad size={112} onChange={s => client.update({ dpad: s })} />
          </View>
        </View>

        {/* Kanan: pedal + gigi */}
        <View style={styles.right}>
          <View style={styles.pedals}>
            <VerticalSlider
              height={170}
              width={72}
              label="REM"
              color={colors.red}
              onChange={v => client.setAxis('lt', v)}
            />
            <View style={styles.pedalGap} />
            <VerticalSlider
              height={170}
              width={72}
              label="GAS"
              color={colors.green}
              onChange={v => client.setAxis('rt', v)}
            />
          </View>

          <View style={styles.gears}>
            <ActionButton
              label="▲"
              size={54}
              color={colors.panelAlt}
              onPressIn={() => client.setButton('gearUp', true)}
              onPressOut={() => client.setButton('gearUp', false)}
            />
            <PressableBox
              label="HB"
              color={colors.amber}
              name="handbrake"
              client={client}
            />
            <ActionButton
              label="▼"
              size={54}
              color={colors.panelAlt}
              onPressIn={() => client.setButton('gearDown', true)}
              onPressOut={() => client.setButton('gearDown', false)}
            />
          </View>
        </View>
      </View>
    </TouchSurface>
  );
}

/** Kotak label sederhana untuk tombol handbrake. */
function PressableBox({ label, color, name, client }) {
  return (
    <View style={styles.hbWrap}>
      <ActionButton
        label={label}
        size={54}
        color={color}
        textStyle={styles.hbText}
        onPressIn={() => client.setButton(name, true)}
        onPressOut={() => client.setButton(name, false)}
      />
      <Text style={styles.hbLabel}>HANDBRAKE</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  left: {
    flex: 0.38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dpadWrap: {
    marginTop: spacing.xs,
  },
  center: {
    flex: 0.28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: spacing.xs,
  },
  centerLabel: {
    color: colors.textDim,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  modeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modeChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  modeText: {
    color: colors.textDim,
    fontSize: 11,
    fontWeight: '700',
  },
  modeTextActive: {
    color: '#fff',
  },
  toggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggleBtnActive: {
    borderColor: colors.green,
    backgroundColor: colors.panelAlt,
  },
  toggleText: {
    color: colors.textDim,
    fontSize: 11,
    fontWeight: '700',
  },
  toggleTextActive: {
    color: colors.green,
  },
  centerBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.md,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
  },
  centerBtnText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '600',
  },
  right: {
    flex: 0.34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pedals: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  pedalGap: {
    width: 26,
  },
  gears: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: spacing.lg,
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  hbWrap: {
    alignItems: 'center',
  },
  hbText: {
    fontSize: 15,
  },
  hbLabel: {
    color: colors.textDim,
    fontSize: 8,
    marginTop: 4,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
