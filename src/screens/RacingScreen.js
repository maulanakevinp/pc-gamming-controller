import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import Svg, { Path, Line, Circle } from 'react-native-svg';
import LayoutHeader from '../components/LayoutHeader';
import SteeringWheel from '../components/SteeringWheel';
import VerticalSlider from '../components/VerticalSlider';
import ActionButton from '../components/ActionButton';
import CenterSlider from '../components/CenterSlider';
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
 * pedal gas/rem, tombol sein, klakson, high beam, slider kamera kiri/kanan,
 * gigi & handbrake.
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
  const compact = longSide < 780;
  const tightHeight = shortSide < 380;
  const wheelSize = Math.round(
    Math.max(195, Math.min(280, shortSide - 116, longSide * 0.3)),
  );
  const pedalWidth = compact ? 58 : 66;
  const pedalHeight = Math.round(Math.max(128, Math.min(156, shortSide - 228)));
  const utilBtnSize = compact || tightHeight ? 42 : 48;
  const gearBtnSize = compact || tightHeight ? 44 : 50;
  const camSliderWidth = compact ? 196 : 220;

  const steer = v => client.setAxis('lx', v);
  const lookHorizontal = v => client.setAxis('rx', v);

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

        {/* Kanan: pedal + tombol sein/klakson/high beam + gigi */}
        <View style={styles.right}>
          <View style={styles.pedals}>
            <VerticalSlider
              height={pedalHeight}
              width={pedalWidth}
              label="REM"
              color={colors.red}
              onChange={v => client.setAxis('lt', v)}
            />
            <View style={styles.pedalGap} />
            <VerticalSlider
              height={pedalHeight}
              width={pedalWidth}
              label="GAS"
              color={colors.green}
              onChange={v => client.setAxis('rt', v)}
            />
            <View style={styles.utilGap} />
            <View style={styles.utilPanel}>
              <View style={styles.utilRow}>
                <UtilityButton
                  icon={<SignalLeftIcon />}
                  label="SEIN KIRI"
                  accessibilityLabel="Sein Kiri"
                  borderStyle={styles.utilBorderAmber}
                  size={utilBtnSize}
                  name="signalLeft"
                  client={client}
                />
                <UtilityButton
                  icon={<SignalRightIcon />}
                  label="SEIN KANAN"
                  accessibilityLabel="Sein Kanan"
                  borderStyle={styles.utilBorderAmber}
                  size={utilBtnSize}
                  name="signalRight"
                  client={client}
                />
              </View>
              <View style={styles.utilRow}>
                <UtilityButton
                  icon={<HornIcon />}
                  label="KLAKSON"
                  accessibilityLabel="Klakson"
                  borderStyle={styles.utilBorderRed}
                  size={utilBtnSize}
                  name="horn"
                  client={client}
                />
                <UtilityButton
                  icon={<HighBeamIcon />}
                  label="HIGH BEAM"
                  accessibilityLabel="High Beam"
                  borderStyle={styles.utilBorderBlue}
                  size={utilBtnSize}
                  name="highBeam"
                  client={client}
                />
              </View>
            </View>
          </View>

          <View style={styles.camSliderWrap}>
            <CenterSlider
              width={camSliderWidth}
              height={28}
              label="TENGOK KIRI / KANAN"
              accessibilityLabel="Kamera Kiri Kanan"
              color={colors.purple}
              onChange={lookHorizontal}
            />
          </View>

          <View style={styles.gears}>
            <ActionButton
              label="▲"
              accessibilityLabel="Gear Up"
              size={gearBtnSize}
              color={colors.panelAlt}
              onPressIn={() => client.setButton('gearUp', true)}
              onPressOut={() => client.setButton('gearUp', false)}
            />
            <PressableBox
              label="HB"
              color={colors.amber}
              size={gearBtnSize}
              name="handbrake"
              client={client}
            />
            <ActionButton
              label="▼"
              accessibilityLabel="Gear Down"
              size={gearBtnSize}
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
function PressableBox({ label, color, size = 48, name, client }) {
  return (
    <View style={styles.hbWrap}>
      <ActionButton
        label={label}
        size={size}
        color={color}
        textStyle={styles.hbText}
        onPressIn={() => client.setButton(name, true)}
        onPressOut={() => client.setButton(name, false)}
      />
      <Text style={styles.hbLabel}>HANDBRAKE</Text>
    </View>
  );
}

/** Tombol utilitas kendaraan (sein, klakson, lampu jauh) dengan ikon SVG. */
function UtilityButton({
  icon,
  label,
  accessibilityLabel,
  borderStyle,
  size,
  name,
  client,
}) {
  return (
    <View style={styles.utilItem}>
      <ActionButton
        label={icon}
        accessibilityLabel={accessibilityLabel}
        size={size}
        color={colors.panelAlt}
        style={[styles.utilBtn, borderStyle]}
        onPressIn={() => client.setButton(name, true)}
        onPressOut={() => client.setButton(name, false)}
      />
      <Text style={styles.utilLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function SignalLeftIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d="M11 5 L3 12 L11 19 L11 14.5 L20 14.5 L20 9.5 L11 9.5 Z"
        fill={colors.amber}
      />
    </Svg>
  );
}

function SignalRightIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d="M13 5 L21 12 L13 19 L13 14.5 L4 14.5 L4 9.5 L13 9.5 Z"
        fill={colors.amber}
      />
    </Svg>
  );
}

function HornIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Circle cx={5.5} cy={12} r={2.2} fill={colors.text} />
      <Path
        d="M7 10.6 L12.4 10.1 L17.5 6.8 L17.5 17.2 L12.4 13.9 L7 13.4 Z"
        fill={colors.text}
      />
      <Path
        d="M19.8 9.2 Q21.8 12 19.8 14.8"
        stroke={colors.red}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

function HighBeamIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d="M12.5 6.5 C17.5 6.5 21 8.8 21 12 C21 15.2 17.5 17.5 12.5 17.5 C13.6 15.6 14 13.8 14 12 C14 10.2 13.6 8.4 12.5 6.5 Z"
        stroke={colors.accent}
        strokeWidth={1.9}
        fill="rgba(47,129,247,0.22)"
        strokeLinejoin="round"
      />
      <Line
        x1={3}
        y1={8.5}
        x2={9.8}
        y2={8.5}
        stroke={colors.accent}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Line
        x1={2.5}
        y1={12}
        x2={10.3}
        y2={12}
        stroke={colors.accent}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Line
        x1={3}
        y1={15.5}
        x2={9.8}
        y2={15.5}
        stroke={colors.accent}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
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
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  left: {
    flex: 0.33,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dpadWrap: {
    marginTop: spacing.xs,
  },
  center: {
    flex: 0.24,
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
    flex: 0.43,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pedals: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pedalGap: {
    width: 16,
  },
  utilGap: {
    width: 14,
  },
  utilPanel: {
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 10,
  },
  utilRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  utilItem: {
    alignItems: 'center',
  },
  utilBtn: {
    borderWidth: 1.5,
  },
  utilBorderAmber: {
    borderColor: 'rgba(241,196,15,0.55)',
  },
  utilBorderRed: {
    borderColor: 'rgba(231,76,60,0.55)',
  },
  utilBorderBlue: {
    borderColor: 'rgba(47,129,247,0.65)',
  },
  utilLabel: {
    color: colors.textDim,
    fontSize: 8,
    marginTop: 4,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  camSliderWrap: {
    marginTop: spacing.sm,
    alignItems: 'center',
  },
  gears: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: spacing.sm,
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
