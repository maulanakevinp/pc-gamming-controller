import {
  normalizeDeltaDeg,
  accumulateSteeringAngle,
} from '../src/components/SteeringWheel';

describe('SteeringWheel 900-degree multi-turn math', () => {
  test('wraps angle deltas smoothly across the +/-180 boundary', () => {
    // Rotating clockwise from +170° to -170° is +20°, not -340°
    expect(normalizeDeltaDeg(-170 - 170)).toBe(20);
    // Rotating counter-clockwise from -170° to +170° is -20°, not +340°
    expect(normalizeDeltaDeg(170 - -170)).toBe(-20);
  });

  test('accumulates beyond 360 degrees up to 450 degrees (900 total) and clamps', () => {
    let angle = 0;
    // Rotate 5 steps of +100° = +500°, should clamp at +450°
    for (let i = 0; i < 5; i += 1) {
      angle = accumulateSteeringAngle(angle, 100, 450);
    }
    expect(angle).toBe(450);

    // Rotate 10 steps of -100° = -550°, should clamp at -450°
    for (let i = 0; i < 10; i += 1) {
      angle = accumulateSteeringAngle(angle, -100, 450);
    }
    expect(angle).toBe(-450);
  });
});
