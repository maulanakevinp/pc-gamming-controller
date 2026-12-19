/**
 * Utilitas kalibrasi sumbu analog kontroler.
 * Dipakai bersama oleh CalibrationScreen (pratinjau kurva) dan
 * ControllerClient (transformasi nilai sebelum dikirim ke PC).
 */

export const AXIS_KEYS = ['lx', 'ly', 'rx', 'ry', 'lt', 'rt', 'steer'];

export const DEFAULT_AXIS_CALIBRATION = {
  deadzone: 0.08,
  linearity: 0.15,
  rawMin: 0,
  rawMax: 1,
};

/** Membuat peta kalibrasi default untuk setiap sumbu. */
export function createDefaultCalibration() {
  return AXIS_KEYS.reduce((acc, key) => {
    acc[key] = { ...DEFAULT_AXIS_CALIBRATION };
    return acc;
  }, {});
}

/**
 * Memetakan besaran input 0..1 menggunakan batas min/max, deadzone, dan linearitas.
 */
export function applyAxisCurve(magnitude, cfg = DEFAULT_AXIS_CALIBRATION) {
  const deadzone = cfg?.deadzone ?? 0;
  const linearity = cfg?.linearity ?? 0;
  const rawMin = cfg?.rawMin ?? 0;
  const rawMax = cfg?.rawMax ?? 1;

  const clamped = Math.max(0, Math.min(1, magnitude || 0));
  const span = rawMax - rawMin;
  if (span <= 0.0001) {
    return 0;
  }

  const scaled = Math.max(0, Math.min(1, (clamped - rawMin) / span));
  if (scaled < deadzone) {
    return 0;
  }

  const norm = (scaled - deadzone) / (1 - deadzone || 1);
  // linearity: 0 = linear, 1 = sangat eksponensial
  const exp = 1 + linearity * 2.5;
  return Math.pow(norm, exp);
}

/**
 * Menerapkan kalibrasi pada nilai sumbu (-1..1 atau 0..1) dengan mempertahankan tanda.
 */
export function calibrateAxis(value, cfg) {
  if (!value) {
    return 0;
  }
  const mapped = applyAxisCurve(Math.abs(value), cfg);
  if (mapped === 0) {
    return 0;
  }
  return value < 0 ? -mapped : mapped;
}
