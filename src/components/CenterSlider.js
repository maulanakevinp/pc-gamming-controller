import React, { useRef, useState } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { colors, radius } from '../theme';
import useTouchGesture from './useTouchGesture';

/**
 * Slider horizontal dua arah (-1..0..+1) dengan titik netral di tengah.
 * Saat jari dilepas, slider otomatis kembali ke tengah (0) — cocok untuk
 * kontrol kamera tengok kiri/kanan (sumbu horizontal analog kanan `rx`).
 *
 * @param {number}   width              lebar track (px)
 * @param {number}   height             tinggi track (px)
 * @param {string}   label              label kecil di atas slider
 * @param {string}   color              warna aksen isi & thumb
 * @param {string}   accessibilityLabel label aksesibilitas
 * @param {function} onChange           callback nilai -1..1
 */
const CenterSlider = ({
  width = 210,
  height = 30,
  label,
  color = colors.purple,
  accessibilityLabel,
  onChange,
}) => {
  const [value, setValue] = useState(0);
  const widthRef = useRef(width);
  widthRef.current = width;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const update = x => {
    const w = widthRef.current || 1;
    const clampedX = Math.max(0, Math.min(w, x));
    const v = (clampedX / w) * 2 - 1;
    const clean = Math.abs(v) < 0.02 ? 0 : v;
    setValue(clean);
    onChangeRef.current?.(clean);
  };

  const release = () => {
    setValue(0);
    onChangeRef.current?.(0);
  };

  const touch = useTouchGesture({
    onStart: p => update(p.x),
    onMove: p => update(p.x),
    onEnd: release,
  });

  const thumbW = 26;
  const thumbH = Math.max(18, height - 6);
  const halfW = width / 2;
  const fillW = Math.abs(value) * halfW;
  const fillLeft = value >= 0 ? halfW : halfW - fillW;
  const thumbLeft = Math.max(
    3,
    Math.min(width - thumbW - 3, ((value + 1) / 2) * width - thumbW / 2),
  );

  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel || label}
        style={[styles.track, { width, height }]}
        {...touch}>
        <View style={styles.centerLine} pointerEvents="none" />
        <View
          style={[
            styles.fill,
            {
              left: fillLeft,
              width: fillW,
              backgroundColor: color,
            },
          ]}
          pointerEvents="none"
        />
        <View style={styles.arrows} pointerEvents="none">
          <Text style={styles.arrowText}>◀</Text>
          <Text style={styles.arrowText}>▶</Text>
        </View>
        <View
          style={[
            styles.thumb,
            {
              width: thumbW,
              height: thumbH,
              left: thumbLeft,
              borderColor: color,
            },
          ]}
          pointerEvents="none">
          <View style={[styles.grip, { backgroundColor: color }]} />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
  },
  label: {
    color: colors.textDim,
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 3,
  },
  track: {
    backgroundColor: colors.panelAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  centerLine: {
    position: 'absolute',
    left: '50%',
    top: 4,
    bottom: 4,
    width: 1,
    backgroundColor: colors.textDim,
    opacity: 0.35,
  },
  fill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    opacity: 0.35,
  },
  arrows: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  arrowText: {
    color: colors.textDim,
    fontSize: 10,
    opacity: 0.65,
  },
  thumb: {
    position: 'absolute',
    borderRadius: radius.sm,
    backgroundColor: colors.panel,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grip: {
    width: 3,
    height: 10,
    borderRadius: 2,
    opacity: 0.85,
  },
});

export default CenterSlider;
