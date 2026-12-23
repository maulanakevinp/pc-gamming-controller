import ControllerClient from '../src/net/ControllerClient';
import {
  applyAxisCurve,
  calibrateAxis,
  createDefaultCalibration,
  DEFAULT_AXIS_CALIBRATION,
} from '../src/utils/calibration';

describe('calibration utilities', () => {
  test('uses 0.0 default deadzone and linearity', () => {
    expect(DEFAULT_AXIS_CALIBRATION.deadzone).toBe(0);
    expect(DEFAULT_AXIS_CALIBRATION.linearity).toBe(0);
    expect(applyAxisCurve(0.5)).toBeCloseTo(0.5, 5);
  });

  test('returns 0 inside deadzone and 1 at full deflection', () => {
    const cfg = { deadzone: 0.2, linearity: 0, rawMin: 0, rawMax: 1 };
    expect(applyAxisCurve(0.15, cfg)).toBe(0);
    expect(applyAxisCurve(0.2, cfg)).toBe(0);
    expect(applyAxisCurve(0.6, cfg)).toBeCloseTo(0.5, 5);
    expect(applyAxisCurve(1, cfg)).toBe(1);
  });

  test('preserves negative sign and respects rawMin/rawMax and linearity', () => {
    const cfg = { deadzone: 0, linearity: 0.4, rawMin: 0.1, rawMax: 0.9 };
    expect(calibrateAxis(-0.1, cfg)).toBe(0);
    expect(calibrateAxis(-0.9, cfg)).toBe(-1);
    // midpoint 0.5 -> scaled 0.5, exp = 1 + 0.4 * 2.5 = 2 -> 0.5^2 = 0.25
    expect(calibrateAxis(-0.5, cfg)).toBeCloseTo(-0.25, 5);
  });

  test('applies antiDeadzone while keeping exact 0 at center', () => {
    const cfg = {
      deadzone: 0,
      antiDeadzone: 0.24,
      linearity: 0,
      rawMin: 0,
      rawMax: 1,
    };
    expect(calibrateAxis(0, cfg)).toBe(0);
    // 1° on 900° wheel (~0.0022) immediately clears 0.24 XInput deadzone
    expect(calibrateAxis(1 / 450, cfg)).toBeGreaterThan(0.24);
    expect(calibrateAxis(-1 / 450, cfg)).toBeLessThan(-0.24);
    // Midpoint maps cleanly to 0.24 + 0.5 * 0.76 = 0.62
    expect(calibrateAxis(0.5, cfg)).toBeCloseTo(0.62, 5);
    expect(calibrateAxis(1, cfg)).toBe(1);
  });
});

describe('ControllerClient calibration integration', () => {
  test('applies per-axis calibration to WebSocket payload', () => {
    const sent = [];
    const client = new ControllerClient();
    client.ws = {
      readyState: 1,
      send: msg => sent.push(JSON.parse(msg)),
    };

    const calibration = createDefaultCalibration();
    calibration.lx = { deadzone: 0.2, linearity: 0, rawMin: 0, rawMax: 1 };
    calibration.rt = { deadzone: 0, linearity: 0.4, rawMin: 0, rawMax: 1 };
    client.setCalibration(calibration);

    client.setAxis('lx', -0.15); // inside deadzone -> 0
    client.setAxis('rt', 0.5); // exp = 2 -> 0.25
    client._flush();

    expect(sent).toHaveLength(1);
    expect(sent[0].axes.lx).toBe(0);
    expect(sent[0].axes.rt).toBe(0.25);

    client.setAxis('lx', -0.6); // norm = 0.5 -> -0.5
    client._flush();

    expect(sent).toHaveLength(2);
    expect(sent[1].axes.lx).toBe(-0.5);
  });
});
