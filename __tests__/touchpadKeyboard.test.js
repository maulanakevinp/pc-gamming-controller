import ControllerClient from '../src/net/ControllerClient';

describe('ControllerClient mouse & keyboard messaging', () => {
  const createMockClient = () => {
    const sent = [];
    const client = new ControllerClient();
    client.ws = {
      readyState: 1,
      send: msg => sent.push(JSON.parse(msg)),
    };
    return { client, sent };
  };

  test('sends mouse move, button, and scroll payloads', () => {
    const { client, sent } = createMockClient();

    client.sendMouseMove(0, 0); // ignored
    client.sendMouseMove(12.4, -7.6);
    client.sendMouseButton('left', 'click');
    client.sendMouseScroll(-2);

    expect(sent).toHaveLength(3);
    expect(sent[0]).toMatchObject({
      type: 'mouse',
      action: 'move',
      dx: 12,
      dy: -8,
    });
    expect(sent[1]).toMatchObject({
      type: 'mouse',
      action: 'click',
      button: 'left',
    });
    expect(sent[2]).toMatchObject({
      type: 'mouse',
      action: 'scroll',
      dy: -2,
    });
  });

  test('sends keyboard keys with modifiers (win, tab, ctrl, arrows)', () => {
    const { client, sent } = createMockClient();

    client.sendKey('win', 'tap', []);
    client.sendKey('tab', 'tap', ['alt']);
    client.sendKey('c', 'tap', ['ctrl']);
    client.sendKey('up', 'tap', []);

    expect(sent).toHaveLength(4);
    expect(sent[0]).toMatchObject({
      type: 'keyboard',
      action: 'tap',
      key: 'win',
      modifiers: [],
    });
    expect(sent[1]).toMatchObject({
      type: 'keyboard',
      action: 'tap',
      key: 'tab',
      modifiers: ['alt'],
    });
    expect(sent[2]).toMatchObject({
      type: 'keyboard',
      action: 'tap',
      key: 'c',
      modifiers: ['ctrl'],
    });
    expect(sent[3]).toMatchObject({
      type: 'keyboard',
      action: 'tap',
      key: 'up',
      modifiers: [],
    });
  });
});
