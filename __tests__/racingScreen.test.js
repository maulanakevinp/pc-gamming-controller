import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import RacingScreen from '../src/screens/RacingScreen';
import ActionButton from '../src/components/ActionButton';
import CenterSlider from '../src/components/CenterSlider';
import Joystick from '../src/components/Joystick';

describe('RacingScreen controls', () => {
  test('renders sein kiri, sein kanan, klakson, high beam, and horizontal camera slider (no joystick)', async () => {
    const client = {
      setAxis: jest.fn(),
      setButton: jest.fn(),
      update: jest.fn(),
    };

    let renderer;
    await ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <RacingScreen
          client={client}
          status="connected"
          onBack={() => {}}
          onOpenCalibration={() => {}}
        />,
      );
    });

    const buttons = renderer.root.findAllByType(ActionButton);
    const byA11y = label =>
      buttons.find(b => b.props.accessibilityLabel === label);

    const expected = [
      ['Sein Kiri', 'signalLeft'],
      ['Sein Kanan', 'signalRight'],
      ['Klakson', 'horn'],
      ['High Beam', 'highBeam'],
    ];

    for (const [label, key] of expected) {
      const btn = byA11y(label);
      expect(btn).toBeDefined();

      btn.props.onPressIn();
      expect(client.setButton).toHaveBeenCalledWith(key, true);

      btn.props.onPressOut();
      expect(client.setButton).toHaveBeenCalledWith(key, false);
    }

    // Analog kanan sudah dihapus
    expect(renderer.root.findAllByType(Joystick)).toHaveLength(0);

    // Slider horizontal kamera hanya menggerakkan sumbu rx (horizontal analog kanan)
    const camSlider = renderer.root.findByType(CenterSlider);
    expect(camSlider).toBeDefined();

    camSlider.props.onChange(-0.8);
    expect(client.setAxis).toHaveBeenCalledWith('rx', -0.8);
    camSlider.props.onChange(0.6);
    expect(client.setAxis).toHaveBeenCalledWith('rx', 0.6);
    camSlider.props.onChange(0);
    expect(client.setAxis).toHaveBeenCalledWith('rx', 0);
    expect(client.setAxis).not.toHaveBeenCalledWith('ry', expect.anything());

    await ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });

  test('CenterSlider outputs -1..+1 horizontally and springs back to 0 on release', async () => {
    const onChange = jest.fn();
    let renderer;
    await ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <CenterSlider width={200} onChange={onChange} label="TENGOK" />,
      );
    });

    const track = renderer.root.find(
      node => node.props.accessibilityRole === 'adjustable',
    );

    const makeTouch = x => ({
      nativeEvent: {
        changedTouches: [{ identifier: 1, locationX: x, locationY: 10 }],
        touches: [{ identifier: 1, locationX: x, locationY: 10 }],
      },
    });

    await ReactTestRenderer.act(() => {
      track.props.onTouchStart(makeTouch(0));
    });
    expect(onChange).toHaveBeenLastCalledWith(-1);

    await ReactTestRenderer.act(() => {
      track.props.onTouchMove(makeTouch(200));
    });
    expect(onChange).toHaveBeenLastCalledWith(1);

    await ReactTestRenderer.act(() => {
      track.props.onTouchEnd(makeTouch(200));
    });
    expect(onChange).toHaveBeenLastCalledWith(0);

    await ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });
});
