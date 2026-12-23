import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import Svg, { Circle, G, Path, Line } from 'react-native-svg';
import { colors } from '../theme';
import useTouchGesture from './useTouchGesture';

/**
 * Normalisasi selisih sudut ke rentang -180..180 derajat
 * agar putaran melewati batas ±180° mulus tanpa lompat.
 */
export function normalizeDeltaDeg(delta) {
  let d = delta;
  while (d > 180) {
    d -= 360;
  }
  while (d < -180) {
    d += 360;
  }
  return d;
}

/**
 * Hitung sudut baru setelah penambahan delta relatif, dibatasi [-maxAngle, maxAngle].
 */
export function accumulateSteeringAngle(currentAngle, deltaDeg, maxAngle) {
  const next = currentAngle + normalizeDeltaDeg(deltaDeg);
  return Math.max(-maxAngle, Math.min(maxAngle, next));
}

/**
 * Setir (steering wheel) multi-putaran (mendukung 270°, 900° ETS2, 1800°, dll).
 *
 * Menggunakan pelacakan sudut relatif (delta) agar bisa diputar lebih dari 360°
 * secara mulus, dilengkapi opsi auto-center halus saat dilepas dan indikator
 * posisi putaran penuh.
 *
 * @param {number}   size            diameter setir (px)
 * @param {number}   maxAngle        sudut maksimum per arah (derajat), default 450 (total 900°)
 * @param {boolean}  autoCenter      kembalikan setir halus ke 0° saat jari dilepas
 * @param {number}   resetSignal     ubah nilainya untuk meluruskan setir ke 0° secara manual
 * @param {boolean}  disabled        nonaktifkan interaksi putar (mis. saat mode atur layout)
 * @param {function} onChange        callback nilai ternormalisasi -1..1
 */
const SteeringWheel = ({
  size = 260,
  maxAngle = 450,
  autoCenter = true,
  resetSignal = 0,
  disabled = false,
  onChange,
}) => {
  const [angle, setAngle] = useState(0);
  const angleRef = useRef(0);
  const lastTouchDegRef = useRef(null);
  const returnTimerRef = useRef(null);
  const maxAngleRef = useRef(maxAngle);
  const autoCenterRef = useRef(autoCenter);
  const onChangeRef = useRef(onChange);

  maxAngleRef.current = maxAngle;
  autoCenterRef.current = autoCenter;
  onChangeRef.current = onChange;

  const r = size / 2;
  const deadRadius = r * 0.12;

  const stopAutoCenter = useCallback(() => {
    if (returnTimerRef.current) {
      clearInterval(returnTimerRef.current);
      returnTimerRef.current = null;
    }
  }, []);

  const applyAngle = useCallback(deg => {
    const limit = maxAngleRef.current || 1;
    const clamped = Math.max(-limit, Math.min(limit, deg));
    angleRef.current = clamped;
    setAngle(clamped);
    const norm = clamped / limit;
    onChangeRef.current?.(Math.abs(norm) < 0.0005 ? 0 : norm);
  }, []);

  const startAutoCenter = useCallback(() => {
    stopAutoCenter();
    if (!autoCenterRef.current || Math.abs(angleRef.current) < 0.5) {
      if (autoCenterRef.current && angleRef.current !== 0) {
        applyAngle(0);
      }
      return;
    }
    const tickMs = 16;
    // Kecepatan balik proporsional agar dari full lock ke 0° terasa natural (~0.75 detik).
    const degPerTick = Math.max(8, (maxAngleRef.current / 0.75) * (tickMs / 1000));
    returnTimerRef.current = setInterval(() => {
      const curr = angleRef.current;
      if (Math.abs(curr) <= degPerTick) {
        applyAngle(0);
        stopAutoCenter();
        return;
      }
      applyAngle(curr > 0 ? curr - degPerTick : curr + degPerTick);
    }, tickMs);
  }, [applyAngle, stopAutoCenter]);

  // Clamp sudut bila pengguna mengganti mode derajat (mis. 900° -> 270°).
  useEffect(() => {
    const limit = maxAngle || 1;
    if (Math.abs(angleRef.current) > limit) {
      applyAngle(angleRef.current);
    } else if (angleRef.current !== 0) {
      onChangeRef.current?.(angleRef.current / limit);
    }
  }, [maxAngle, applyAngle]);

  // Reset manual ke 0° ketika resetSignal berubah.
  useEffect(() => {
    if (resetSignal > 0) {
      stopAutoCenter();
      applyAngle(0);
    }
  }, [resetSignal, applyAngle, stopAutoCenter]);

  // Hentikan auto-center saat kontrol dinonaktifkan (mis. masuk mode edit layout).
  useEffect(() => {
    if (disabled) {
      lastTouchDegRef.current = null;
      stopAutoCenter();
    }
  }, [disabled, stopAutoCenter]);

  // Bersihkan timer saat unmount.
  useEffect(() => stopAutoCenter, [stopAutoCenter]);

  const pointToDeg = (x, y) => {
    const rad = Math.atan2(y - r, x - r);
    return (rad * 180) / Math.PI + 90;
  };

  const touch = useTouchGesture({
    disabled,
    onStart: p => {
      if (disabled) {
        return;
      }
      stopAutoCenter();
      const dist = Math.hypot(p.x - r, p.y - r);
      lastTouchDegRef.current = dist >= deadRadius ? pointToDeg(p.x, p.y) : null;
    },
    onMove: p => {
      if (disabled) {
        return;
      }
      const dist = Math.hypot(p.x - r, p.y - r);
      if (dist < deadRadius) {
        return;
      }
      const currDeg = pointToDeg(p.x, p.y);
      if (lastTouchDegRef.current === null) {
        lastTouchDegRef.current = currDeg;
        return;
      }
      const delta = currDeg - lastTouchDegRef.current;
      lastTouchDegRef.current = currDeg;
      const next = accumulateSteeringAngle(
        angleRef.current,
        delta,
        maxAngleRef.current,
      );
      applyAngle(next);
    },
    onEnd: () => {
      lastTouchDegRef.current = null;
      if (!disabled && autoCenterRef.current) {
        startAutoCenter();
      }
    },
  });

  const inner = r * 0.34;
  const rim = r * 0.86;
  const markerHalfW = Math.max(8, r * 0.11);
  const markerHalfH = Math.max(5, r * 0.065);
  const compactBadge = size < 170;
  const ratio = Math.max(-1, Math.min(1, angle / (maxAngle || 1)));
  const atLock = Math.abs(ratio) >= 0.99;
  const roundedDeg = Math.round(angle);

  return (
    <View style={styles.root}>
      <View style={{ width: size, height: size }} {...touch}>
        <Svg width={size} height={size}>
          <G rotation={angle} origin={`${r}, ${r}`}>
            <Circle
              cx={r}
              cy={r}
              r={rim}
              fill="none"
              stroke={colors.panelAlt}
              strokeWidth={r * 0.16}
            />
            <Circle
              cx={r}
              cy={r}
              r={rim}
              fill="none"
              stroke={atLock ? colors.amber : colors.accent}
              strokeWidth={r * 0.16}
              strokeDasharray={`${Math.PI * 2 * rim * 0.02} ${Math.PI * 2 * rim}`}
            />
            <Circle cx={r} cy={r} r={inner} fill={colors.panelAlt} />
            {/* Palang setir */}
            <Line
              x1={r - rim}
              y1={r}
              x2={r + rim}
              y2={r}
              stroke={colors.border}
              strokeWidth={r * 0.11}
            />
            <Line
              x1={r}
              y1={r}
              x2={r}
              y2={r + rim}
              stroke={colors.border}
              strokeWidth={r * 0.11}
            />
            {/* Penanda atas */}
            <Path
              d={`M ${r - markerHalfW} ${r - rim + markerHalfH} L ${r} ${
                r - rim - markerHalfH
              } L ${r + markerHalfW} ${r - rim + markerHalfH} Z`}
              fill={atLock ? colors.amber : colors.accent}
            />
          </G>
        </Svg>
        <View
          style={[styles.badge, compactBadge && styles.badgeCompact]}
          pointerEvents="none">
          <Text
            style={[
              styles.badgeText,
              compactBadge && styles.badgeTextCompact,
              atLock && styles.badgeLock,
            ]}>
            {roundedDeg > 0 ? `+${roundedDeg}°` : `${roundedDeg}°`}
          </Text>
        </View>
      </View>

      {/* Indikator bar posisi putaran (penting saat >360°) */}
      <View style={[styles.lockTrack, { width: size * 0.85 }]}>
        <View style={styles.lockCenter} />
        <View
          style={[
            styles.lockFill,
            {
              backgroundColor: atLock ? colors.amber : colors.accent,
              width: `${Math.abs(ratio) * 50}%`,
              left: ratio >= 0 ? '50%' : `${50 - Math.abs(ratio) * 50}%`,
            },
          ]}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    bottom: -4,
    alignSelf: 'center',
    backgroundColor: colors.panel,
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badgeCompact: {
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  badgeText: {
    color: colors.textDim,
    fontSize: 12,
    fontWeight: '700',
  },
  badgeTextCompact: {
    fontSize: 10,
  },
  badgeLock: {
    color: colors.amber,
  },
  lockTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.panelAlt,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 10,
    overflow: 'hidden',
    position: 'relative',
  },
  lockCenter: {
    position: 'absolute',
    left: '50%',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: colors.textDim,
    opacity: 0.4,
  },
  lockFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 3,
  },
});

export default SteeringWheel;
