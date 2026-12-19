import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import LayoutHeader from '../components/LayoutHeader';
import { colors, radius, spacing } from '../theme';

const MOVE_SENSITIVITY = 1.6;
const SCROLL_STEP_PX = 10;

const NUM_ROW = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const SYM_NUM_ROW = ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')'];

const ROW_Q = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
const SYM_ROW_Q = ['-', '=', '[', ']', '\\', ';', "'", ',', '.', '/'];

const ROW_A = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'];
const SYM_ROW_A = ['`', '~', '_', '+', '{', '}', '|', ':', '"'];

const ROW_Z = ['z', 'x', 'c', 'v', 'b', 'n', 'm'];
const SYM_ROW_Z = ['<', '>', '?', '/', '@', '#', '$'];

/** Ikon logo Windows 4 kotak. */
function WindowsIcon({ size = 13, color = colors.text }) {
  const half = size / 2 - 1;
  const second = size / 2 + 1;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Rect x={0} y={0} width={half} height={half} rx={1} fill={color} />
      <Rect x={second} y={0} width={half} height={half} rx={1} fill={color} />
      <Rect x={0} y={second} width={half} height={half} rx={1} fill={color} />
      <Rect
        x={second}
        y={second}
        width={half}
        height={half}
        rx={1}
        fill={color}
      />
    </Svg>
  );
}

/** Tombol keyboard dengan dukungan opsional auto-repeat saat ditekan lama. */
function KeyButton({
  label,
  icon,
  active = false,
  accent = false,
  flex = 1,
  onPress,
  onLongPress,
  repeat = false,
  style,
  textStyle,
}) {
  const timerRef = useRef(null);
  const intervalRef = useRef(null);
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;

  const stopRepeat = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => stopRepeat, [stopRepeat]);

  const handlePressIn = () => {
    if (!repeat) {
      return;
    }
    onPressRef.current?.();
    stopRepeat();
    timerRef.current = setTimeout(() => {
      intervalRef.current = setInterval(() => {
        onPressRef.current?.();
      }, 75);
    }, 350);
  };

  return (
    <Pressable
      onPress={repeat ? undefined : onPress}
      onLongPress={repeat ? undefined : onLongPress}
      onPressIn={repeat ? handlePressIn : undefined}
      onPressOut={repeat ? stopRepeat : undefined}
      style={({ pressed }) => [
        styles.key,
        flex !== null && { flex },
        accent && styles.keyAccent,
        active && styles.keyActive,
        pressed && styles.keyPressed,
        style,
      ]}>
      {icon}
      {label ? (
        <Text
          numberOfLines={1}
          style={[
            styles.keyText,
            active && styles.keyTextActive,
            textStyle,
          ]}>
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

/**
 * Layar Touchpad & Keyboard dalam orientasi vertikal (portrait):
 * - Atas: Touchpad (geser kursor, ketuk klik kiri, 2 jari scroll / klik kanan)
 *   + tombol klik kiri, tengah, kanan.
 * - Bawah: Keyboard lengkap + tombol Windows, Tab, Ctrl, Alt, Esc, Panah.
 */
export default function TouchpadKeyboardScreen({ client, status, onBack }) {
  const [touching, setTouching] = useState(false);
  const [symbols, setSymbols] = useState(false);
  const [mods, setMods] = useState({
    ctrl: false,
    alt: false,
    shift: false,
    win: false,
  });

  const gesture = useRef({
    active: false,
    startTime: 0,
    maxFingers: 0,
    totalDist: 0,
    lastX: 0,
    lastY: 0,
    lastTwoY: 0,
    scrollAccum: 0,
    carryX: 0,
    carryY: 0,
  });

  const activeModifiers = () =>
    Object.keys(mods).filter(key => mods[key]);

  const clearModifiers = () => {
    setMods(prev =>
      prev.ctrl || prev.alt || prev.shift || prev.win
        ? { ctrl: false, alt: false, shift: false, win: false }
        : prev,
    );
  };

  const toggleModifier = name => {
    setMods(prev => ({ ...prev, [name]: !prev[name] }));
  };

  const pressKey = key => {
    const active = activeModifiers();
    client.sendKey(key, 'tap', active);
    if (active.length > 0) {
      clearModifiers();
    }
  };

  const pressWin = () => {
    const active = activeModifiers();
    if (mods.win) {
      toggleModifier('win');
      return;
    }
    client.sendKey('win', 'tap', active);
    if (active.length > 0) {
      clearModifiers();
    }
  };

  const avgY = touches => {
    let sum = 0;
    for (let i = 0; i < touches.length; i += 1) {
      sum += touches[i].pageY;
    }
    return sum / (touches.length || 1);
  };

  const onPadStart = e => {
    const touches = e.nativeEvent.touches || [];
    if (!touches.length) {
      return;
    }
    const g = gesture.current;
    if (!g.active) {
      g.active = true;
      g.startTime = Date.now();
      g.maxFingers = touches.length;
      g.totalDist = 0;
      g.scrollAccum = 0;
      g.carryX = 0;
      g.carryY = 0;
    } else {
      g.maxFingers = Math.max(g.maxFingers, touches.length);
    }
    g.lastX = touches[0].pageX;
    g.lastY = touches[0].pageY;
    if (touches.length >= 2) {
      g.lastTwoY = avgY(touches);
    }
    setTouching(true);
  };

  const onPadMove = e => {
    const touches = e.nativeEvent.touches || [];
    if (!touches.length) {
      return;
    }
    const g = gesture.current;
    g.maxFingers = Math.max(g.maxFingers, touches.length);

    if (touches.length >= 2) {
      const currY = avgY(touches);
      const dy = currY - g.lastTwoY;
      g.lastTwoY = currY;
      g.totalDist += Math.abs(dy);
      g.scrollAccum += dy;
      const steps = Math.trunc(g.scrollAccum / SCROLL_STEP_PX);
      if (steps !== 0) {
        g.scrollAccum -= steps * SCROLL_STEP_PX;
        client.sendMouseScroll(steps);
      }
      return;
    }

    const dx = touches[0].pageX - g.lastX;
    const dy = touches[0].pageY - g.lastY;
    g.lastX = touches[0].pageX;
    g.lastY = touches[0].pageY;
    g.totalDist += Math.hypot(dx, dy);

    g.carryX += dx * MOVE_SENSITIVITY;
    g.carryY += dy * MOVE_SENSITIVITY;
    const sendX = Math.trunc(g.carryX);
    const sendY = Math.trunc(g.carryY);
    if (sendX !== 0 || sendY !== 0) {
      g.carryX -= sendX;
      g.carryY -= sendY;
      client.sendMouseMove(sendX, sendY);
    }
  };

  const onPadEnd = e => {
    const remaining = e.nativeEvent.touches || [];
    const g = gesture.current;
    if (remaining.length > 0) {
      g.lastX = remaining[0].pageX;
      g.lastY = remaining[0].pageY;
      if (remaining.length >= 2) {
        g.lastTwoY = avgY(remaining);
      }
      return;
    }

    const duration = Date.now() - g.startTime;
    if (g.active && duration < 260) {
      if (g.maxFingers === 1 && g.totalDist < 10) {
        client.sendMouseButton('left', 'click');
      } else if (g.maxFingers >= 2 && g.totalDist < 16) {
        client.sendMouseButton('right', 'click');
      }
    }
    g.active = false;
    setTouching(false);
  };

  const onPadCancel = () => {
    gesture.current.active = false;
    setTouching(false);
  };

  const numKeys = symbols ? SYM_NUM_ROW : NUM_ROW;
  const qKeys = symbols ? SYM_ROW_Q : ROW_Q;
  const aKeys = symbols ? SYM_ROW_A : ROW_A;
  const zKeys = symbols ? SYM_ROW_Z : ROW_Z;

  const formatLetter = k =>
    !symbols && mods.shift ? k.toUpperCase() : k;

  return (
    <View style={styles.container}>
      <LayoutHeader
        title="Touchpad & Keyboard"
        subtitle="Mouse & Tombol PC"
        status={status}
        onBack={onBack}
      />

      {/* Bagian Atas: Touchpad + Tombol Klik Mouse */}
      <View style={styles.touchpadSection}>
        <View
          style={[styles.touchpad, touching && styles.touchpadActive]}
          onTouchStart={onPadStart}
          onTouchMove={onPadMove}
          onTouchEnd={onPadEnd}
          onTouchCancel={onPadCancel}>
          <Text style={styles.padTitle}>TOUCHPAD</Text>
          <Text style={styles.padHint}>
            Geser: kursor • Ketuk: klik kiri • 2 jari: scroll / klik kanan
          </Text>
        </View>

        <View style={styles.mouseRow}>
          <Pressable
            style={({ pressed }) => [
              styles.mouseBtn,
              pressed && styles.mouseBtnPressed,
            ]}
            onPressIn={() => client.sendMouseButton('left', 'down')}
            onPressOut={() => client.sendMouseButton('left', 'up')}>
            <Text style={styles.mouseBtnText}>Klik Kiri</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.mouseBtn,
              styles.mouseBtnMid,
              pressed && styles.mouseBtnPressed,
            ]}
            onPressIn={() => client.sendMouseButton('middle', 'down')}
            onPressOut={() => client.sendMouseButton('middle', 'up')}>
            <Text style={styles.mouseBtnText}>Tengah</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.mouseBtn,
              pressed && styles.mouseBtnPressed,
            ]}
            onPressIn={() => client.sendMouseButton('right', 'down')}
            onPressOut={() => client.sendMouseButton('right', 'up')}>
            <Text style={styles.mouseBtnText}>Klik Kanan</Text>
          </Pressable>
        </View>
      </View>

      {/* Bagian Bawah: Keyboard PC */}
      <View style={styles.keyboard}>
        {/* Baris 1: Tombol khusus PC (Esc, Tab, Ctrl, Win, Alt, Del) */}
        <View style={styles.keyRow}>
          <KeyButton
            label="ESC"
            accent
            textStyle={styles.smallKeyText}
            onPress={() => pressKey('esc')}
          />
          <KeyButton
            label="TAB"
            accent
            textStyle={styles.smallKeyText}
            onPress={() => pressKey('tab')}
          />
          <KeyButton
            label="CTRL"
            accent
            active={mods.ctrl}
            textStyle={styles.smallKeyText}
            onPress={() => toggleModifier('ctrl')}
          />
          <KeyButton
            label="WIN"
            icon={
              <WindowsIcon
                size={11}
                color={mods.win ? '#fff' : colors.accent}
              />
            }
            accent
            active={mods.win}
            style={styles.winKey}
            textStyle={styles.smallKeyText}
            onPress={pressWin}
            onLongPress={() => toggleModifier('win')}
          />
          <KeyButton
            label="ALT"
            accent
            active={mods.alt}
            textStyle={styles.smallKeyText}
            onPress={() => toggleModifier('alt')}
          />
          <KeyButton
            label="DEL"
            accent
            textStyle={styles.smallKeyText}
            onPress={() => pressKey('delete')}
          />
        </View>

        {/* Baris 2: Angka / Simbol */}
        <View style={styles.keyRow}>
          {numKeys.map(k => (
            <KeyButton key={k} label={k} onPress={() => pressKey(k)} />
          ))}
        </View>

        {/* Baris 3: QWERTY */}
        <View style={styles.keyRow}>
          {qKeys.map(k => (
            <KeyButton
              key={k}
              label={formatLetter(k)}
              onPress={() => pressKey(k)}
            />
          ))}
        </View>

        {/* Baris 4: ASDF */}
        <View style={[styles.keyRow, styles.rowIndent]}>
          {aKeys.map(k => (
            <KeyButton
              key={k}
              label={formatLetter(k)}
              onPress={() => pressKey(k)}
            />
          ))}
        </View>

        {/* Baris 5: Shift + ZXCV + Backspace */}
        <View style={styles.keyRow}>
          <KeyButton
            label="⇧"
            accent
            active={mods.shift}
            flex={1.45}
            onPress={() => toggleModifier('shift')}
          />
          {zKeys.map(k => (
            <KeyButton
              key={k}
              label={formatLetter(k)}
              onPress={() => pressKey(k)}
            />
          ))}
          <KeyButton
            label="⌫"
            accent
            flex={1.45}
            repeat
            onPress={() => pressKey('backspace')}
          />
        </View>

        {/* Baris 6: Simbol, Spasi, Enter */}
        <View style={styles.keyRow}>
          <KeyButton
            label={symbols ? 'ABC' : '?123'}
            accent
            flex={1.5}
            textStyle={styles.smallKeyText}
            onPress={() => setSymbols(prev => !prev)}
          />
          <KeyButton label="," flex={0.9} onPress={() => pressKey(',')} />
          <KeyButton
            label="SPACE"
            flex={3.8}
            textStyle={styles.smallKeyText}
            onPress={() => pressKey('space')}
          />
          <KeyButton label="." flex={0.9} onPress={() => pressKey('.')} />
          <KeyButton
            label="⏎"
            accent
            flex={1.7}
            onPress={() => pressKey('enter')}
          />
        </View>

        {/* Baris 7: Navigasi & Tombol Panah */}
        <View style={styles.keyRow}>
          <KeyButton
            label="HOME"
            accent
            textStyle={styles.smallKeyText}
            onPress={() => pressKey('home')}
          />
          <KeyButton
            label="◀"
            accent
            repeat
            onPress={() => pressKey('left')}
          />
          <KeyButton
            label="▲"
            accent
            repeat
            onPress={() => pressKey('up')}
          />
          <KeyButton
            label="▼"
            accent
            repeat
            onPress={() => pressKey('down')}
          />
          <KeyButton
            label="▶"
            accent
            repeat
            onPress={() => pressKey('right')}
          />
          <KeyButton
            label="END"
            accent
            textStyle={styles.smallKeyText}
            onPress={() => pressKey('end')}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  touchpadSection: {
    flex: 1,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.sm,
    gap: 8,
  },
  touchpad: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.panel,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  touchpadActive: {
    borderColor: colors.accent,
    backgroundColor: colors.panelAlt,
  },
  padTitle: {
    color: colors.textDim,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  padHint: {
    color: colors.textDim,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 6,
    opacity: 0.75,
  },
  mouseRow: {
    flexDirection: 'row',
    gap: 8,
  },
  mouseBtn: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mouseBtnMid: {
    flex: 0.6,
  },
  mouseBtnPressed: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  mouseBtnText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  keyboard: {
    paddingHorizontal: 6,
    paddingTop: 6,
    paddingBottom: spacing.sm,
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 5,
  },
  keyRow: {
    flexDirection: 'row',
    gap: 4,
  },
  rowIndent: {
    paddingHorizontal: 14,
  },
  key: {
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 3,
  },
  keyAccent: {
    backgroundColor: colors.panelAlt,
  },
  keyActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  keyPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.96 }],
  },
  winKey: {
    gap: 4,
  },
  keyText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  keyTextActive: {
    color: '#fff',
  },
  smallKeyText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
