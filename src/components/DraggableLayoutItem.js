import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../theme';
import { clampItemPosition, computeItemFrame } from '../utils/racingLayout';

/**
 * Pembungkus elemen kontrol yang dapat diposisikan bebas di dalam canvas.
 *
 * - Mode main (`editMode = false`): transparan tanpa bingkai, tidak menghalangi
 *   multi-touch `TouchSurface`. Elemen dengan `visible = false` tidak dirender.
 * - Mode atur layout (`editMode = true`): menampilkan bingkai putus-putus,
 *   label nama elemen, dukungan drag & drop via `PanResponder`, serta tampilan
 *   transparan untuk elemen yang disembunyikan agar tetap mudah dikembalikan.
 */
export default function DraggableLayoutItem({
  id,
  label,
  item,
  canvasSize,
  estimatedSize,
  editMode,
  selected,
  onSelect,
  onMove,
  children,
}) {
  const [measured, setMeasured] = useState(null);

  const effectiveSize =
    measured && measured.scale === item.scale
      ? { width: measured.width, height: measured.height }
      : estimatedSize;

  const frame = computeItemFrame(
    item,
    effectiveSize.width,
    effectiveSize.height,
    canvasSize.width,
    canvasSize.height,
  );

  // Simpan referensi nilai terbaru agar callback PanResponder selalu sinkron.
  const latestRef = useRef({});
  latestRef.current = {
    id,
    item,
    canvasSize,
    effectiveSize,
    editMode,
    onSelect,
    onMove,
  };
  const dragStartRef = useRef({ x: item.x, y: item.y });

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => Boolean(latestRef.current.editMode),
        onMoveShouldSetPanResponder: () => Boolean(latestRef.current.editMode),
        onPanResponderGrant: () => {
          const cur = latestRef.current;
          dragStartRef.current = { x: cur.item.x, y: cur.item.y };
          cur.onSelect?.(cur.id);
        },
        onPanResponderMove: (_evt, gesture) => {
          const cur = latestRef.current;
          const cw = Math.max(1, cur.canvasSize.width);
          const ch = Math.max(1, cur.canvasSize.height);
          const rawX = dragStartRef.current.x + gesture.dx / cw;
          const rawY = dragStartRef.current.y + gesture.dy / ch;
          const clamped = clampItemPosition(
            rawX,
            rawY,
            cur.effectiveSize.width,
            cur.effectiveSize.height,
            cw,
            ch,
          );
          cur.onMove?.(cur.id, clamped.x, clamped.y);
        },
        onPanResponderTerminationRequest: () => false,
      }),
    [],
  );

  if (!editMode && !item.visible) {
    return null;
  }

  const handleLayout = event => {
    const { width, height } = event.nativeEvent.layout;
    if (width <= 0 || height <= 0) {
      return;
    }
    setMeasured(prev => {
      if (
        prev &&
        prev.scale === item.scale &&
        Math.abs(prev.width - width) < 1 &&
        Math.abs(prev.height - height) < 1
      ) {
        return prev;
      }
      return { width, height, scale: item.scale };
    });
  };

  return (
    <View
      testID={`layout-item-${id}`}
      accessibilityLabel={editMode ? `Atur ${label}` : undefined}
      onLayout={handleLayout}
      style={[
        styles.wrapper,
        {
          left: frame.left,
          top: frame.top,
        },
        editMode && styles.editBox,
        editMode && selected && styles.editBoxSelected,
        editMode && !item.visible && styles.editBoxHidden,
      ]}
      {...(editMode ? panResponder.panHandlers : {})}>
      <View
        style={editMode && !item.visible ? styles.hiddenContent : undefined}
        pointerEvents={editMode ? 'none' : 'auto'}>
        {children}
      </View>

      {editMode ? (
        <View
          pointerEvents="none"
          style={[styles.tag, selected && styles.tagSelected]}>
          <Text
            style={[styles.tagText, selected && styles.tagTextSelected]}
            numberOfLines={1}>
            {item.visible ? label : `${label} (OFF)`}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  editBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(241,196,15,0.65)',
    borderRadius: radius.md,
    backgroundColor: 'rgba(20,26,36,0.35)',
    padding: 4,
    zIndex: 10,
  },
  editBoxSelected: {
    borderColor: colors.accent,
    borderStyle: 'solid',
    backgroundColor: 'rgba(47,129,247,0.16)',
    zIndex: 30,
  },
  editBoxHidden: {
    borderColor: 'rgba(139,152,171,0.55)',
    backgroundColor: 'rgba(11,15,22,0.45)',
  },
  hiddenContent: {
    opacity: 0.28,
  },
  tag: {
    position: 'absolute',
    top: -11,
    left: 6,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: 'rgba(241,196,15,0.7)',
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  tagSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  tagText: {
    color: colors.amber,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  tagTextSelected: {
    color: '#fff',
  },
});
