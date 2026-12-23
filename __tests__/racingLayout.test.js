import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import RacingScreen from '../src/screens/RacingScreen';
import SteeringWheel from '../src/components/SteeringWheel';
import Dpad from '../src/components/Dpad';
import {
  RACING_LAYOUT_ITEMS,
  SCALE_MAX,
  SCALE_MIN,
  clampItemPosition,
  computeItemFrame,
  createDefaultRacingLayout,
  createRightHandRacingLayout,
  sanitizeRacingLayout,
  updateLayoutItem,
} from '../src/utils/racingLayout';

describe('racingLayout utilities', () => {
  test('default and right-hand presets define all control items cleanly', () => {
    const def = createDefaultRacingLayout();
    const rhd = createRightHandRacingLayout();

    for (const { id } of RACING_LAYOUT_ITEMS) {
      expect(def[id]).toBeDefined();
      expect(rhd[id]).toBeDefined();
      expect(def[id].visible).toBe(true);
      expect(rhd[id].visible).toBe(true);
    }

    expect(def.wheel.x).toBeLessThan(0.5);
    expect(rhd.wheel.x).toBeGreaterThan(0.5);
    // Rem tetap berada di sebelah kiri gas pada kedua preset
    expect(def.brake.x).toBeLessThan(def.gas.x);
    expect(rhd.brake.x).toBeLessThan(rhd.gas.x);
  });

  test('sanitizeRacingLayout recovers safely from invalid or partial data', () => {
    const sanitized = sanitizeRacingLayout({
      wheel: { x: 2.5, y: -1, scale: 9, visible: false },
      gas: { x: Number.NaN, y: 0.4, scale: 0.1 },
    });

    expect(sanitized.wheel).toEqual({
      x: 1,
      y: 0,
      scale: SCALE_MAX,
      visible: false,
    });
    expect(sanitized.gas.scale).toBe(SCALE_MIN);
    expect(sanitized.gas.y).toBe(0.4);
    expect(sanitized.gas.visible).toBe(true);
    expect(sanitized.brake).toEqual(createDefaultRacingLayout().brake);
  });

  test('clampItemPosition and computeItemFrame keep items inside canvas', () => {
    const clamped = clampItemPosition(-0.5, 1.8, 200, 100, 800, 400);
    expect(clamped.x).toBeCloseTo(0.125, 3);
    expect(clamped.y).toBeCloseTo(0.875, 3);

    const frame = computeItemFrame({ x: 1, y: 1 }, 200, 100, 800, 400);
    expect(frame).toEqual({ left: 600, top: 300 });
  });

  test('updateLayoutItem updates target immutably and clamps scale', () => {
    const base = createDefaultRacingLayout();
    const next = updateLayoutItem(base, 'wheel', { scale: 2.4, x: 0.6 });
    expect(base.wheel.scale).toBe(1);
    expect(next.wheel.scale).toBe(SCALE_MAX);
    expect(next.wheel.x).toBe(0.6);
  });
});

describe('SteeringWheel disabled mode', () => {
  test('ignores touch gestures when disabled (edit layout mode)', async () => {
    const onChange = jest.fn();
    let renderer;
    await ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <SteeringWheel size={200} disabled onChange={onChange} />,
      );
    });

    const touchTarget = renderer.root.find(
      node => typeof node.props.onTouchStart === 'function',
    );

    const makeTouch = (x, y) => ({
      nativeEvent: {
        changedTouches: [{ identifier: 1, locationX: x, locationY: y }],
        touches: [{ identifier: 1, locationX: x, locationY: y }],
      },
    });

    await ReactTestRenderer.act(() => {
      touchTarget.props.onTouchStart(makeTouch(100, 20));
      touchTarget.props.onTouchMove(makeTouch(180, 100));
      touchTarget.props.onTouchEnd(makeTouch(180, 100));
    });

    expect(onChange).not.toHaveBeenCalled();

    await ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });
});

describe('RacingScreen customizable layout editor', () => {
  const createClient = () => ({
    setAxis: jest.fn(),
    setButton: jest.fn(),
    update: jest.fn(),
  });

  const findPressableByLabel = (root, label) =>
    root.find(
      node =>
        node.props?.accessibilityLabel === label &&
        typeof node.props?.onPress === 'function',
    );

  test('allows scaling wheel, switching preset, and saving custom layout', async () => {
    const client = createClient();
    const onSaveLayout = jest.fn();

    let renderer;
    try {
      await ReactTestRenderer.act(() => {
        renderer = ReactTestRenderer.create(
          <RacingScreen
            client={client}
            status="connected"
            onBack={() => {}}
            onOpenCalibration={() => {}}
            onSaveLayout={onSaveLayout}
          />,
        );
      });

      const initialSize = renderer.root.findByType(SteeringWheel).props.size;

      // Masuk ke Mode Atur Layout
      await ReactTestRenderer.act(() => {
        findPressableByLabel(renderer.root, 'Atur Layout').props.onPress();
      });

      // Input kontroler harus dinetralkan saat masuk edit mode
      expect(client.update).toHaveBeenCalledWith(
        expect.objectContaining({ lx: 0, rx: 0, lt: 0, rt: 0 }),
      );
      expect(renderer.root.findByType(SteeringWheel).props.disabled).toBe(true);

      // Terapkan preset Setir Kanan & perbesar setir
      await ReactTestRenderer.act(() => {
        findPressableByLabel(renderer.root, 'Preset Setir Kanan').props.onPress();
      });
      await ReactTestRenderer.act(() => {
        findPressableByLabel(renderer.root, 'Perbesar Elemen').props.onPress();
      });

      const enlargedSize = renderer.root.findByType(SteeringWheel).props.size;
      expect(enlargedSize).toBeGreaterThan(initialSize);

      // Simpan perubahan
      await ReactTestRenderer.act(() => {
        findPressableByLabel(renderer.root, 'Simpan Layout').props.onPress();
      });

      expect(onSaveLayout).toHaveBeenCalledTimes(1);
      const saved = onSaveLayout.mock.calls[0][0];
      expect(saved.wheel.x).toBeGreaterThan(0.5);
      expect(saved.wheel.scale).toBeCloseTo(1.1, 2);
      expect(renderer.root.findByType(SteeringWheel).props.disabled).toBe(false);
    } finally {
      if (renderer) {
        await ReactTestRenderer.act(() => {
          renderer.unmount();
        });
      }
    }
  });

  test('allows hiding an element and cancelling discards unsaved changes', async () => {
    const client = createClient();
    const onSaveLayout = jest.fn();

    let renderer;
    try {
      await ReactTestRenderer.act(() => {
        renderer = ReactTestRenderer.create(
          <RacingScreen
            client={client}
            status="connected"
            onBack={() => {}}
            onOpenCalibration={() => {}}
            onSaveLayout={onSaveLayout}
          />,
        );
      });

      // Masuk edit mode, ubah skala, lalu Batal -> tidak tersimpan
      await ReactTestRenderer.act(() => {
        findPressableByLabel(renderer.root, 'Atur Layout').props.onPress();
      });
      await ReactTestRenderer.act(() => {
        findPressableByLabel(renderer.root, 'Perkecil Elemen').props.onPress();
      });
      await ReactTestRenderer.act(() => {
        findPressableByLabel(renderer.root, 'Batal Atur Layout').props.onPress();
      });

      expect(onSaveLayout).not.toHaveBeenCalled();

      // Masuk edit mode lagi, pilih D-Pad via drag grant, sembunyikan, lalu Simpan
      await ReactTestRenderer.act(() => {
        findPressableByLabel(renderer.root, 'Atur Layout').props.onPress();
      });
      const dpadItem = renderer.root.find(
        node => node.props?.testID === 'layout-item-dpad',
      );
      await ReactTestRenderer.act(() => {
        dpadItem.props.onResponderGrant?.({
          nativeEvent: { touches: [], changedTouches: [] },
          touchHistory: {
            touchBank: [],
            numberActiveTouches: 0,
            indexOfSingleActiveTouch: 0,
            mostRecentTimeStamp: 0,
          },
        });
      });

      await ReactTestRenderer.act(() => {
        findPressableByLabel(
          renderer.root,
          'Sembunyikan Elemen',
        ).props.onPress();
      });
      await ReactTestRenderer.act(() => {
        findPressableByLabel(renderer.root, 'Simpan Layout').props.onPress();
      });

      expect(onSaveLayout).toHaveBeenCalledTimes(1);
      expect(onSaveLayout.mock.calls[0][0].dpad.visible).toBe(false);
      // Di mode main, D-Pad yang disembunyikan tidak dirender
      expect(renderer.root.findAllByType(Dpad)).toHaveLength(0);
    } finally {
      if (renderer) {
        await ReactTestRenderer.act(() => {
          renderer.unmount();
        });
      }
    }
  });
});
