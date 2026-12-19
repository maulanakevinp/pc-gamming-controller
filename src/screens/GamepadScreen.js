import React from 'react';
import { View, StyleSheet } from 'react-native';
import LayoutHeader from '../components/LayoutHeader';
import Joystick from '../components/Joystick';
import Dpad from '../components/Dpad';
import ActionButton from '../components/ActionButton';
import VerticalSlider from '../components/VerticalSlider';
import TouchSurface from '../components/TouchSurface';
import { colors, spacing } from '../theme';

/**
 * Layout klasik gamepad: 2 analog stick, D-Pad, 4 tombol aksi,
 * 2 bumper (LB/RB), 2 trigger (LT/RT), tombol Back/Start & L3/R3.
 */
export default function GamepadScreen({
  client,
  status,
  onBack,
  onOpenCalibration,
}) {
  const press = name => ({
    onPressIn: () => client.setButton(name, true),
    onPressOut: () => client.setButton(name, false),
  });

  return (
    <TouchSurface style={styles.container}>
      <LayoutHeader
        title="Gamepad"
        subtitle="Dual Analog"
        status={status}
        onBack={onBack}
        onOpenCalibration={onOpenCalibration}
      />

      {/* Baris bumper & tombol menu Back/Start */}
      <View style={styles.bumpers}>
        <ActionButton
          label="LB"
          size={58}
          color={colors.panelAlt}
          textStyle={styles.bumperText}
          {...press('LB')}
        />
        <View style={styles.menuButtons}>
          <ActionButton
            label="BACK"
            color={colors.panelAlt}
            style={styles.menuBtn}
            textStyle={styles.menuText}
            {...press('back')}
          />
          <ActionButton
            label="START"
            color={colors.panelAlt}
            style={styles.menuBtn}
            textStyle={styles.menuText}
            {...press('start')}
          />
        </View>
        <ActionButton
          label="RB"
          size={58}
          color={colors.panelAlt}
          textStyle={styles.bumperText}
          {...press('RB')}
        />
      </View>

      <View style={styles.main}>
        {/* Kiri: stick + D-Pad */}
        <View style={styles.side}>
          <Joystick
            size={150}
            onMove={(x, y) => {
              client.setAxis('lx', x);
              client.setAxis('ly', y);
            }}
          />
          <View style={styles.spacer} />
          <Dpad
            size={128}
            onChange={s => client.update({ dpad: s })}
          />
        </View>

        {/* Tengah: pedal trigger LT & RT + tombol L3 & R3 */}
        <View style={styles.center}>
          <View style={styles.triggers}>
            <VerticalSlider
              height={150}
              label="LT"
              color={colors.red}
              onChange={v => client.setAxis('lt', v)}
            />
            <VerticalSlider
              height={150}
              label="RT"
              color={colors.green}
              onChange={v => client.setAxis('rt', v)}
            />
          </View>
          <View style={styles.thumbButtons}>
            <ActionButton
              label="L3"
              size={48}
              color={colors.panelAlt}
              textStyle={styles.bumperText}
              {...press('L3')}
            />
            <ActionButton
              label="R3"
              size={48}
              color={colors.panelAlt}
              textStyle={styles.bumperText}
              {...press('R3')}
            />
          </View>
        </View>

        {/* Kanan: stick + tombol aksi */}
        <View style={styles.side}>
          <View style={styles.abxy}>
            <ActionButton
              label="Y"
              color={colors.amber}
              {...press('Y')}
              style={styles.abxyTop}
            />
            <View style={styles.abxyRow}>
              <ActionButton label="X" color={colors.accent} {...press('X')} />
              <ActionButton label="B" color={colors.red} {...press('B')} />
            </View>
            <ActionButton
              label="A"
              color={colors.green}
              {...press('A')}
              style={styles.abxyBottom}
            />
          </View>
          <View style={styles.spacer} />
          <Joystick
            size={150}
            color={colors.purple}
            onMove={(x, y) => {
              client.setAxis('rx', x);
              client.setAxis('ry', y);
            }}
          />
        </View>
      </View>
    </TouchSurface>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  bumpers: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    marginTop: spacing.sm,
  },
  bumperText: {
    fontSize: 13,
    color: colors.textDim,
  },
  menuButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  menuBtn: {
    width: 72,
    height: 34,
    borderRadius: 17,
  },
  menuText: {
    fontSize: 11,
    color: colors.textDim,
    letterSpacing: 0.6,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  side: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  triggers: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 36,
  },
  thumbButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    marginTop: spacing.md,
  },
  spacer: {
    height: 28,
  },
  abxy: {
    alignItems: 'center',
  },
  abxyRow: {
    flexDirection: 'row',
    gap: 18,
    marginVertical: 10,
  },
  abxyTop: {
    marginBottom: 0,
  },
  abxyBottom: {
    marginTop: 0,
  },
});
