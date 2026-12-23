import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import Svg, { Path, Line, G } from 'react-native-svg';
import LayoutHeader from '../components/LayoutHeader';
import HorizontalSlider from '../components/HorizontalSlider';
import { colors, radius, spacing } from '../theme';
import {
  applyAxisCurve,
  DEFAULT_AXIS_CALIBRATION,
} from '../utils/calibration';

/** Visualisasi kurva respons sumbu (batas min/max, deadzone, anti-deadzone, linearitas). */
function CurvePreview({ config }) {
  const w = 240;
  const h = 140;
  const pad = 12;

  const { deadzone, antiDeadzone = 0, linearity, rawMin, rawMax } = config;
  const effectiveDeadzone = Math.max(
    0,
    Math.min(1, rawMin + deadzone * Math.max(0, rawMax - rawMin)),
  );

  const points = useMemo(() => {
    const pts = [];
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps; // 0..1 input
      const mapped = applyAxisCurve(t, {
        deadzone,
        antiDeadzone,
        linearity,
        rawMin,
        rawMax,
      });
      const x = pad + t * (w - pad * 2);
      const y = h - pad - mapped * (h - pad * 2);
      pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [deadzone, antiDeadzone, linearity, rawMin, rawMax]);

  const antiY = h - pad - Math.max(0, Math.min(0.5, antiDeadzone)) * (h - pad * 2);

  return (
    <View style={styles.previewWrap}>
      <Svg width={w} height={h}>
        {/* grid */}
        <G stroke={colors.border} strokeWidth={1}>
          <Line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} />
          <Line x1={pad} y1={pad} x2={pad} y2={h - pad} />
        </G>
        {/* garis deadzone efektif */}
        <Line
          x1={pad + effectiveDeadzone * (w - pad * 2)}
          y1={pad}
          x2={pad + effectiveDeadzone * (w - pad * 2)}
          y2={h - pad}
          stroke={colors.red}
          strokeWidth={1}
          strokeDasharray="4 4"
        />
        {/* garis anti-deadzone */}
        {antiDeadzone > 0 ? (
          <Line
            x1={pad}
            y1={antiY}
            x2={w - pad}
            y2={antiY}
            stroke={colors.amber}
            strokeWidth={1}
            strokeDasharray="4 4"
          />
        ) : null}
        <Path d={points} stroke={colors.accent} strokeWidth={2.5} fill="none" />
      </Svg>
      <Text style={styles.previewLabel}>Kurva respons sumbu</Text>
    </View>
  );
}

const AXES = ['LX', 'LY', 'RX', 'RY', 'LT', 'RT', 'STEER'];

const AXIS_HINTS = {
  LX: 'Stick Kiri X / Setir Racing',
  LY: 'Stick Kiri Y',
  RX: 'Stick Kanan X (Kamera)',
  RY: 'Stick Kanan Y (Kamera)',
  LT: 'Trigger Kiri / Pedal Rem',
  RT: 'Trigger Kanan / Pedal Gas',
  STEER: 'Rudder (Flight)',
};

/**
 * Layar kalibrasi: deadzone, anti-deadzone, linearitas, dan batas min/max per sumbu.
 */
export default function CalibrationScreen({
  status = 'idle',
  settings,
  onChange,
  onBack,
  onReset,
}) {
  const [axis, setAxis] = useState('LX');
  const axisKey = axis.toLowerCase();
  const s = settings?.[axisKey] || DEFAULT_AXIS_CALIBRATION;

  const applyGtaWheelPreset = () => {
    setAxis('LX');
    onChange('lx', {
      deadzone: 0,
      antiDeadzone: 0.24,
      linearity: 0,
      rawMin: 0,
      rawMax: 1,
    });
  };

  return (
    <View style={styles.container}>
      <LayoutHeader
        title="Kalibrasi"
        subtitle={`${axis} — ${AXIS_HINTS[axis]}`}
        status={status}
        onBack={onBack}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.sectionLabel}>Pilih Sumbu</Text>
        <View style={styles.axisRow}>
          {AXES.map(a => (
            <Pressable
              key={a}
              onPress={() => setAxis(a)}
              style={[styles.axisChip, axis === a && styles.axisChipActive]}>
              <Text
                style={[
                  styles.axisChipText,
                  axis === a && styles.axisChipTextActive,
                ]}>
                {a}
              </Text>
            </Pressable>
          ))}
        </View>

        <CurvePreview config={s} />

        <View style={styles.card}>
          <HorizontalSlider
            label="Deadzone"
            min={0}
            max={0.5}
            step={0.01}
            value={s.deadzone}
            onChange={v => onChange(axisKey, { deadzone: v })}
            color={colors.red}
          />
          <HorizontalSlider
            label="Anti-Deadzone (Kompensasi Game)"
            min={0}
            max={0.4}
            step={0.01}
            value={s.antiDeadzone ?? 0}
            onChange={v => onChange(axisKey, { antiDeadzone: v })}
            color={colors.amber}
          />
          <HorizontalSlider
            label="Linearitas"
            min={0}
            max={1}
            step={0.05}
            value={s.linearity}
            onChange={v => onChange(axisKey, { linearity: v })}
            color={colors.purple}
          />
          <HorizontalSlider
            label="Batas Minimum"
            min={0}
            max={0.5}
            step={0.01}
            value={s.rawMin}
            onChange={v => onChange(axisKey, { rawMin: v })}
            color={colors.accent}
          />
          <HorizontalSlider
            label="Batas Maksimum"
            min={0.5}
            max={1}
            step={0.01}
            value={s.rawMax}
            onChange={v => onChange(axisKey, { rawMax: v })}
            color={colors.green}
          />
        </View>

        <Pressable style={styles.presetBtn} onPress={applyGtaWheelPreset}>
          <Text style={styles.presetText}>
            Preset Setir 900° GTA V (LX: DZ 0 • Anti-DZ 0.24 • Lin 0)
          </Text>
        </Pressable>

        <View style={styles.resetRow}>
          <Pressable
            style={styles.resetBtn}
            onPress={() => onReset?.(axisKey)}>
            <Text style={styles.resetText}>Reset {axis}</Text>
          </Pressable>
          <Pressable style={styles.resetBtn} onPress={() => onReset?.()}>
            <Text style={styles.resetText}>Reset semua</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  sectionLabel: {
    color: colors.textDim,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  axisRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  axisChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
  },
  axisChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  axisChipText: {
    color: colors.textDim,
    fontSize: 12,
    fontWeight: '700',
  },
  axisChipTextActive: {
    color: '#fff',
  },
  previewWrap: {
    alignItems: 'center',
    marginVertical: spacing.lg,
  },
  previewLabel: {
    color: colors.textDim,
    fontSize: 11,
    marginTop: 6,
  },
  card: {
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  presetBtn: {
    marginTop: spacing.md,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.panelAlt,
    borderWidth: 1,
    borderColor: colors.amber,
  },
  presetText: {
    color: colors.amber,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  resetRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: spacing.lg,
  },
  resetBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  resetText: {
    color: colors.textDim,
    fontSize: 14,
    fontWeight: '600',
  },
});
