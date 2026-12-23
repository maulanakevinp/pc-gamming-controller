import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  useWindowDimensions,
  NativeModules,
} from 'react-native';
import Svg, { Path, Line, Circle } from 'react-native-svg';
import LayoutHeader from '../components/LayoutHeader';
import SteeringWheel from '../components/SteeringWheel';
import VerticalSlider from '../components/VerticalSlider';
import ActionButton from '../components/ActionButton';
import CenterSlider from '../components/CenterSlider';
import Dpad from '../components/Dpad';
import TouchSurface from '../components/TouchSurface';
import DraggableLayoutItem from '../components/DraggableLayoutItem';
import { colors, spacing, radius } from '../theme';
import {
  RACING_LAYOUT_ITEM_MAP,
  SCALE_MAX,
  SCALE_MIN,
  SCALE_STEP,
  cloneRacingLayout,
  createDefaultRacingLayout,
  createRightHandRacingLayout,
  sanitizeRacingLayout,
  updateLayoutItem,
} from '../utils/racingLayout';
import {
  loadRacingLayout,
  saveRacingLayout,
} from '../utils/layoutStorage';

const WHEEL_MODES = [
  { label: '270°', maxAngle: 135 },
  { label: '900°', maxAngle: 450 },
  { label: '1800°', maxAngle: 900 },
];

const HEADER_ESTIMATED_HEIGHT = 56;

/**
 * Layout balap / truk (ETS2): setir multi-putaran (270°/900°/1800°),
 * pedal gas/rem, tombol sein, klakson, high beam, slider kamera kiri/kanan,
 * gigi & handbrake — seluruh posisi, ukuran, dan visibilitas kontrol dapat
 * diatur sendiri oleh pengguna melalui Mode Atur Layout.
 */
export default function RacingScreen({
  client,
  status,
  onBack,
  onOpenCalibration,
  layout: externalLayout,
  onSaveLayout,
}) {
  const [maxAngle, setMaxAngle] = useState(450); // Default 900° (ETS2)
  const [autoCenter, setAutoCenter] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);

  const [savedLayout, setSavedLayout] = useState(() =>
    externalLayout
      ? sanitizeRacingLayout(externalLayout)
      : createDefaultRacingLayout(),
  );
  const [editMode, setEditMode] = useState(false);
  const [draftLayout, setDraftLayout] = useState(null);
  const [selectedId, setSelectedId] = useState('wheel');
  const [layoutVersion, setLayoutVersion] = useState(0);

  const { width, height } = useWindowDimensions();
  const [measuredCanvas, setMeasuredCanvas] = useState(null);

  const canvasSize = measuredCanvas || {
    width: Math.max(320, width),
    height: Math.max(220, height - HEADER_ESTIMATED_HEIGHT),
  };

  // Sinkronkan bila layout dikirim dari parent (App.tsx).
  useEffect(() => {
    if (externalLayout) {
      setSavedLayout(sanitizeRacingLayout(externalLayout));
      setLayoutVersion(v => v + 1);
    }
  }, [externalLayout]);

  // Bila dipakai standalone & modul storage native tersedia, muat otomatis.
  useEffect(() => {
    if (externalLayout || !NativeModules?.LayoutStorage) {
      return undefined;
    }
    let cancelled = false;
    loadRacingLayout().then(loaded => {
      if (!cancelled) {
        setSavedLayout(loaded);
        setLayoutVersion(v => v + 1);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [externalLayout]);

  const activeLayout = editMode && draftLayout ? draftLayout : savedLayout;

  const shortSide = Math.min(width, height);
  const longSide = Math.max(width, height);
  const compact = longSide < 780;
  const tightHeight = shortSide < 380;

  const baseWheelSize = Math.round(
    Math.max(195, Math.min(280, shortSide - 116, longSide * 0.3)),
  );
  const basePedalWidth = compact ? 58 : 66;
  const basePedalHeight = Math.round(
    Math.max(128, Math.min(156, shortSide - 228)),
  );
  const baseUtilBtnSize = compact || tightHeight ? 42 : 48;
  const baseGearBtnSize = compact || tightHeight ? 44 : 50;
  const baseCamSliderWidth = compact ? 196 : 220;
  const baseCamSliderHeight = 28;
  const baseDpadSize = compact || tightHeight ? 104 : 112;

  const scaleOf = id => activeLayout[id]?.scale ?? 1;

  const wheelSize = Math.round(baseWheelSize * scaleOf('wheel'));
  const dpadSize = Math.round(baseDpadSize * scaleOf('dpad'));
  const brakeW = Math.round(basePedalWidth * scaleOf('brake'));
  const brakeH = Math.round(basePedalHeight * scaleOf('brake'));
  const gasW = Math.round(basePedalWidth * scaleOf('gas'));
  const gasH = Math.round(basePedalHeight * scaleOf('gas'));
  const utilBtnSize = Math.round(baseUtilBtnSize * scaleOf('utilities'));
  const camW = Math.round(baseCamSliderWidth * scaleOf('camera'));
  const camH = Math.round(
    Math.max(22, baseCamSliderHeight * scaleOf('camera')),
  );
  const gearBtnSize = Math.round(baseGearBtnSize * scaleOf('gears'));
  const ctrlScale = scaleOf('wheelControls');

  const steer = v => client.setAxis('lx', v);
  const lookHorizontal = v => client.setAxis('rx', v);

  const handleCanvasLayout = useCallback(event => {
    const { width: cw, height: ch } = event.nativeEvent.layout;
    if (cw > 0 && ch > 0) {
      setMeasuredCanvas(prev => {
        if (
          prev &&
          Math.abs(prev.width - cw) < 1 &&
          Math.abs(prev.height - ch) < 1
        ) {
          return prev;
        }
        return { width: cw, height: ch };
      });
    }
  }, []);

  const enterEditMode = useCallback(() => {
    // Netralkan input kontroler agar tidak ada tombol/pedal yang nyangkut di PC.
    client?.update?.({
      lx: 0,
      rx: 0,
      lt: 0,
      rt: 0,
      buttons: {},
      dpad: { up: false, down: false, left: false, right: false },
    });
    setResetSignal(n => n + 1);
    setDraftLayout(cloneRacingLayout(savedLayout));
    setSelectedId('wheel');
    setEditMode(true);
  }, [client, savedLayout]);

  const cancelEditMode = useCallback(() => {
    setDraftLayout(null);
    setEditMode(false);
    setLayoutVersion(v => v + 1);
  }, []);

  const confirmEditMode = useCallback(() => {
    const next = sanitizeRacingLayout(draftLayout || savedLayout);
    setSavedLayout(next);
    setDraftLayout(null);
    setEditMode(false);
    setLayoutVersion(v => v + 1);
    if (onSaveLayout) {
      onSaveLayout(next);
    } else {
      saveRacingLayout(next);
    }
  }, [draftLayout, savedLayout, onSaveLayout]);

  const handleMoveItem = useCallback((id, nextX, nextY) => {
    setDraftLayout(prev =>
      prev ? updateLayoutItem(prev, id, { x: nextX, y: nextY }) : prev,
    );
  }, []);

  const adjustSelectedScale = useCallback(
    delta => {
      setDraftLayout(prev => {
        if (!prev || !selectedId || !prev[selectedId]) {
          return prev;
        }
        const currScale = prev[selectedId].scale ?? 1;
        return updateLayoutItem(prev, selectedId, {
          scale: currScale + delta,
        });
      });
    },
    [selectedId],
  );

  const toggleSelectedVisibility = useCallback(() => {
    setDraftLayout(prev => {
      if (!prev || !selectedId || !prev[selectedId]) {
        return prev;
      }
      return updateLayoutItem(prev, selectedId, {
        visible: !prev[selectedId].visible,
      });
    });
  }, [selectedId]);

  const applyPreset = useCallback(presetLayout => {
    setDraftLayout(cloneRacingLayout(presetLayout));
  }, []);

  const selectedItem = activeLayout[selectedId];
  const selectedMeta = RACING_LAYOUT_ITEM_MAP[selectedId];
  const selectedPercent = Math.round((selectedItem?.scale ?? 1) * 100);
  const canShrink = (selectedItem?.scale ?? 1) > SCALE_MIN + 0.001;
  const canGrow = (selectedItem?.scale ?? 1) < SCALE_MAX - 0.001;

  return (
    <TouchSurface
      style={styles.container}
      disabled={editMode}
      layoutVersion={layoutVersion}>
      {editMode ? (
        <View style={styles.editorBar}>
          <Pressable
            style={styles.editorCancelBtn}
            onPress={cancelEditMode}
            accessibilityLabel="Batal Atur Layout">
            <Text style={styles.editorCancelText}>Batal</Text>
          </Pressable>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.editorScrollContent}
            style={styles.editorScroll}>
            <View style={styles.editorGroup}>
              <Pressable
                style={styles.presetChip}
                onPress={() => applyPreset(createDefaultRacingLayout())}
                accessibilityLabel="Preset Default">
                <Text style={styles.presetChipText}>Default</Text>
              </Pressable>
              <Pressable
                style={styles.presetChip}
                onPress={() => applyPreset(createRightHandRacingLayout())}
                accessibilityLabel="Preset Setir Kanan">
                <Text style={styles.presetChipText}>Setir Kanan</Text>
              </Pressable>
            </View>

            <View style={styles.editorDivider} />

            {selectedItem && selectedMeta ? (
              <View style={styles.editorGroup}>
                <View style={styles.selectedPill}>
                  <Text style={styles.selectedPillText} numberOfLines={1}>
                    {selectedMeta.label}
                  </Text>
                </View>

                <Pressable
                  style={[styles.stepBtn, !canShrink && styles.stepBtnDisabled]}
                  onPress={() => adjustSelectedScale(-SCALE_STEP)}
                  disabled={!canShrink}
                  accessibilityLabel="Perkecil Elemen">
                  <Text style={styles.stepBtnText}>−</Text>
                </Pressable>
                <Text style={styles.scaleText}>{selectedPercent}%</Text>
                <Pressable
                  style={[styles.stepBtn, !canGrow && styles.stepBtnDisabled]}
                  onPress={() => adjustSelectedScale(SCALE_STEP)}
                  disabled={!canGrow}
                  accessibilityLabel="Perbesar Elemen">
                  <Text style={styles.stepBtnText}>+</Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.visBtn,
                    !selectedItem.visible && styles.visBtnHidden,
                  ]}
                  onPress={toggleSelectedVisibility}
                  accessibilityLabel={
                    selectedItem.visible
                      ? 'Sembunyikan Elemen'
                      : 'Tampilkan Elemen'
                  }>
                  <Text
                    style={[
                      styles.visBtnText,
                      !selectedItem.visible && styles.visBtnTextHidden,
                    ]}>
                    {selectedItem.visible ? 'Tampil' : 'Sembunyi'}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </ScrollView>

          <Pressable
            style={styles.editorSaveBtn}
            onPress={confirmEditMode}
            accessibilityLabel="Simpan Layout">
            <Text style={styles.editorSaveText}>Simpan</Text>
          </Pressable>
        </View>
      ) : (
        <LayoutHeader
          title="Racing / Truck"
          subtitle={`Setir ${maxAngle * 2}° + Pedals`}
          status={status}
          onBack={onBack}
          onEditLayout={enterEditMode}
          onOpenCalibration={onOpenCalibration}
        />
      )}

      <View style={styles.canvas} onLayout={handleCanvasLayout}>
        {editMode ? <GridOverlay width={canvasSize.width} height={canvasSize.height} /> : null}

        {/* 1. Setir multi-putaran */}
        <DraggableLayoutItem
          id="wheel"
          label="Setir"
          item={activeLayout.wheel}
          canvasSize={canvasSize}
          estimatedSize={{ width: wheelSize, height: wheelSize + 18 }}
          editMode={editMode}
          selected={selectedId === 'wheel'}
          onSelect={setSelectedId}
          onMove={handleMoveItem}>
          <SteeringWheel
            size={wheelSize}
            maxAngle={maxAngle}
            autoCenter={autoCenter}
            resetSignal={resetSignal}
            disabled={editMode}
            onChange={steer}
          />
        </DraggableLayoutItem>

        {/* 2. Panel pengaturan derajat putaran & auto-center */}
        <DraggableLayoutItem
          id="wheelControls"
          label="Panel Setir"
          item={activeLayout.wheelControls}
          canvasSize={canvasSize}
          estimatedSize={{
            width: Math.round(166 * ctrlScale),
            height: Math.round(118 * ctrlScale),
          }}
          editMode={editMode}
          selected={selectedId === 'wheelControls'}
          onSelect={setSelectedId}
          onMove={handleMoveItem}>
          <View
            style={[
              styles.wheelControlsCard,
              {
                gap: Math.max(4, Math.round(7 * ctrlScale)),
                paddingHorizontal: Math.max(4, Math.round(6 * ctrlScale)),
                paddingVertical: Math.max(4, Math.round(6 * ctrlScale)),
              },
            ]}>
            <Text
              style={[
                styles.centerLabel,
                { fontSize: Math.max(8, Math.round(10 * ctrlScale)) },
              ]}>
              PUTARAN SETIR
            </Text>
            <View
              style={[
                styles.modeRow,
                { gap: Math.max(4, Math.round(6 * ctrlScale)) },
              ]}>
              {WHEEL_MODES.map(m => {
                const active = maxAngle === m.maxAngle;
                return (
                  <Pressable
                    key={m.label}
                    onPress={() => setMaxAngle(m.maxAngle)}
                    style={[
                      styles.modeChip,
                      {
                        paddingHorizontal: Math.max(
                          6,
                          Math.round(10 * ctrlScale),
                        ),
                        paddingVertical: Math.max(4, Math.round(6 * ctrlScale)),
                      },
                      active && styles.modeChipActive,
                    ]}>
                    <Text
                      style={[
                        styles.modeText,
                        { fontSize: Math.max(9, Math.round(11 * ctrlScale)) },
                        active && styles.modeTextActive,
                      ]}>
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => setAutoCenter(prev => !prev)}
              style={[
                styles.toggleBtn,
                {
                  paddingHorizontal: Math.max(8, Math.round(14 * ctrlScale)),
                  paddingVertical: Math.max(5, Math.round(8 * ctrlScale)),
                },
                autoCenter && styles.toggleBtnActive,
              ]}>
              <Text
                style={[
                  styles.toggleText,
                  { fontSize: Math.max(9, Math.round(11 * ctrlScale)) },
                  autoCenter && styles.toggleTextActive,
                ]}>
                Auto-Center: {autoCenter ? 'ON' : 'OFF'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setResetSignal(n => n + 1)}
              style={[
                styles.centerBtn,
                {
                  paddingHorizontal: Math.max(8, Math.round(14 * ctrlScale)),
                  paddingVertical: Math.max(4, Math.round(7 * ctrlScale)),
                },
              ]}>
              <Text
                style={[
                  styles.centerBtnText,
                  { fontSize: Math.max(9, Math.round(11 * ctrlScale)) },
                ]}>
                Luruskan Setir (0°)
              </Text>
            </Pressable>
          </View>
        </DraggableLayoutItem>

        {/* 3. D-Pad */}
        <DraggableLayoutItem
          id="dpad"
          label="D-Pad"
          item={activeLayout.dpad}
          canvasSize={canvasSize}
          estimatedSize={{ width: dpadSize, height: dpadSize }}
          editMode={editMode}
          selected={selectedId === 'dpad'}
          onSelect={setSelectedId}
          onMove={handleMoveItem}>
          <Dpad size={dpadSize} onChange={s => client.update({ dpad: s })} />
        </DraggableLayoutItem>

        {/* 4. Pedal Rem */}
        <DraggableLayoutItem
          id="brake"
          label="Pedal Rem"
          item={activeLayout.brake}
          canvasSize={canvasSize}
          estimatedSize={{ width: brakeW, height: brakeH + 24 }}
          editMode={editMode}
          selected={selectedId === 'brake'}
          onSelect={setSelectedId}
          onMove={handleMoveItem}>
          <VerticalSlider
            height={brakeH}
            width={brakeW}
            label="REM"
            color={colors.red}
            onChange={v => client.setAxis('lt', v)}
          />
        </DraggableLayoutItem>

        {/* 5. Pedal Gas */}
        <DraggableLayoutItem
          id="gas"
          label="Pedal Gas"
          item={activeLayout.gas}
          canvasSize={canvasSize}
          estimatedSize={{ width: gasW, height: gasH + 24 }}
          editMode={editMode}
          selected={selectedId === 'gas'}
          onSelect={setSelectedId}
          onMove={handleMoveItem}>
          <VerticalSlider
            height={gasH}
            width={gasW}
            label="GAS"
            color={colors.green}
            onChange={v => client.setAxis('rt', v)}
          />
        </DraggableLayoutItem>

        {/* 6. Panel tombol sein, klakson & high beam */}
        <DraggableLayoutItem
          id="utilities"
          label="Sein & Lampu"
          item={activeLayout.utilities}
          canvasSize={canvasSize}
          estimatedSize={{
            width: utilBtnSize * 2 + 34,
            height: utilBtnSize * 2 + 56,
          }}
          editMode={editMode}
          selected={selectedId === 'utilities'}
          onSelect={setSelectedId}
          onMove={handleMoveItem}>
          <View style={styles.utilPanel}>
            <View style={styles.utilRow}>
              <UtilityButton
                icon={<SignalLeftIcon />}
                label="SEIN KIRI"
                accessibilityLabel="Sein Kiri"
                borderStyle={styles.utilBorderAmber}
                size={utilBtnSize}
                name="signalLeft"
                client={client}
              />
              <UtilityButton
                icon={<SignalRightIcon />}
                label="SEIN KANAN"
                accessibilityLabel="Sein Kanan"
                borderStyle={styles.utilBorderAmber}
                size={utilBtnSize}
                name="signalRight"
                client={client}
              />
            </View>
            <View style={styles.utilRow}>
              <UtilityButton
                icon={<HornIcon />}
                label="KLAKSON"
                accessibilityLabel="Klakson"
                borderStyle={styles.utilBorderRed}
                size={utilBtnSize}
                name="horn"
                client={client}
              />
              <UtilityButton
                icon={<HighBeamIcon />}
                label="HIGH BEAM"
                accessibilityLabel="High Beam"
                borderStyle={styles.utilBorderBlue}
                size={utilBtnSize}
                name="highBeam"
                client={client}
              />
            </View>
          </View>
        </DraggableLayoutItem>

        {/* 7. Slider kamera kiri/kanan */}
        <DraggableLayoutItem
          id="camera"
          label="Kamera"
          item={activeLayout.camera}
          canvasSize={canvasSize}
          estimatedSize={{ width: camW, height: camH + 16 }}
          editMode={editMode}
          selected={selectedId === 'camera'}
          onSelect={setSelectedId}
          onMove={handleMoveItem}>
          <CenterSlider
            width={camW}
            height={camH}
            label="TENGOK KIRI / KANAN"
            accessibilityLabel="Kamera Kiri Kanan"
            color={colors.purple}
            onChange={lookHorizontal}
          />
        </DraggableLayoutItem>

        {/* 8. Gigi & handbrake */}
        <DraggableLayoutItem
          id="gears"
          label="Gigi & HB"
          item={activeLayout.gears}
          canvasSize={canvasSize}
          estimatedSize={{
            width: gearBtnSize * 3 + 60,
            height: gearBtnSize + 30,
          }}
          editMode={editMode}
          selected={selectedId === 'gears'}
          onSelect={setSelectedId}
          onMove={handleMoveItem}>
          <View style={styles.gears}>
            <ActionButton
              label="▲"
              accessibilityLabel="Gear Up"
              size={gearBtnSize}
              color={colors.panelAlt}
              onPressIn={() => client.setButton('gearUp', true)}
              onPressOut={() => client.setButton('gearUp', false)}
            />
            <PressableBox
              label="HB"
              color={colors.amber}
              size={gearBtnSize}
              name="handbrake"
              client={client}
            />
            <ActionButton
              label="▼"
              accessibilityLabel="Gear Down"
              size={gearBtnSize}
              color={colors.panelAlt}
              onPressIn={() => client.setButton('gearDown', true)}
              onPressOut={() => client.setButton('gearDown', false)}
            />
          </View>
        </DraggableLayoutItem>

        {editMode ? (
          <View style={styles.editHintWrap} pointerEvents="none">
            <Text style={styles.editHintText}>
              Geser kontrol untuk memindahkan • Ketuk untuk atur ukuran / tampilkan
            </Text>
          </View>
        ) : null}
      </View>
    </TouchSurface>
  );
}

/** Garis bantu grid tipis di latar canvas saat Mode Atur Layout aktif. */
function GridOverlay({ width, height }) {
  const cols = [0.25, 0.5, 0.75];
  const rows = [0.25, 0.5, 0.75];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={width} height={height}>
        {cols.map(f => (
          <Line
            key={`c-${f}`}
            x1={width * f}
            y1={0}
            x2={width * f}
            y2={height}
            stroke={f === 0.5 ? 'rgba(47,129,247,0.28)' : 'rgba(139,152,171,0.14)'}
            strokeWidth={1}
            strokeDasharray="4 6"
          />
        ))}
        {rows.map(f => (
          <Line
            key={`r-${f}`}
            x1={0}
            y1={height * f}
            x2={width}
            y2={height * f}
            stroke={f === 0.5 ? 'rgba(47,129,247,0.28)' : 'rgba(139,152,171,0.14)'}
            strokeWidth={1}
            strokeDasharray="4 6"
          />
        ))}
      </Svg>
    </View>
  );
}

/** Kotak label sederhana untuk tombol handbrake. */
function PressableBox({ label, color, size = 48, name, client }) {
  return (
    <View style={styles.hbWrap}>
      <ActionButton
        label={label}
        size={size}
        color={color}
        textStyle={styles.hbText}
        onPressIn={() => client.setButton(name, true)}
        onPressOut={() => client.setButton(name, false)}
      />
      <Text style={styles.hbLabel}>HANDBRAKE</Text>
    </View>
  );
}

/** Tombol utilitas kendaraan (sein, klakson, lampu jauh) dengan ikon SVG. */
function UtilityButton({
  icon,
  label,
  accessibilityLabel,
  borderStyle,
  size,
  name,
  client,
}) {
  return (
    <View style={styles.utilItem}>
      <ActionButton
        label={icon}
        accessibilityLabel={accessibilityLabel}
        size={size}
        color={colors.panelAlt}
        style={[styles.utilBtn, borderStyle]}
        onPressIn={() => client.setButton(name, true)}
        onPressOut={() => client.setButton(name, false)}
      />
      <Text style={styles.utilLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function SignalLeftIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d="M11 5 L3 12 L11 19 L11 14.5 L20 14.5 L20 9.5 L11 9.5 Z"
        fill={colors.amber}
      />
    </Svg>
  );
}

function SignalRightIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d="M13 5 L21 12 L13 19 L13 14.5 L4 14.5 L4 9.5 L13 9.5 Z"
        fill={colors.amber}
      />
    </Svg>
  );
}

function HornIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Circle cx={5.5} cy={12} r={2.2} fill={colors.text} />
      <Path
        d="M7 10.6 L12.4 10.1 L17.5 6.8 L17.5 17.2 L12.4 13.9 L7 13.4 Z"
        fill={colors.text}
      />
      <Path
        d="M19.8 9.2 Q21.8 12 19.8 14.8"
        stroke={colors.red}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

function HighBeamIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d="M12.5 6.5 C17.5 6.5 21 8.8 21 12 C21 15.2 17.5 17.5 12.5 17.5 C13.6 15.6 14 13.8 14 12 C14 10.2 13.6 8.4 12.5 6.5 Z"
        stroke={colors.accent}
        strokeWidth={1.9}
        fill="rgba(47,129,247,0.22)"
        strokeLinejoin="round"
      />
      <Line
        x1={3}
        y1={8.5}
        x2={9.8}
        y2={8.5}
        stroke={colors.accent}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Line
        x1={2.5}
        y1={12}
        x2={10.3}
        y2={12}
        stroke={colors.accent}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Line
        x1={3}
        y1={15.5}
        x2={9.8}
        y2={15.5}
        stroke={colors.accent}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  canvas: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  editorBar: {
    height: HEADER_ESTIMATED_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    backgroundColor: colors.panel,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 8,
  },
  editorScroll: {
    flex: 1,
  },
  editorScrollContent: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  editorGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editorDivider: {
    width: 1,
    height: 22,
    backgroundColor: colors.border,
    marginHorizontal: 2,
  },
  editorCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.md,
    backgroundColor: colors.panelAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  editorCancelText: {
    color: colors.textDim,
    fontSize: 12,
    fontWeight: '700',
  },
  editorSaveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  editorSaveText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.panelAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  presetChipText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
  },
  selectedPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(47,129,247,0.18)',
    borderWidth: 1,
    borderColor: colors.accent,
  },
  selectedPillText: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '800',
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.panelAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnDisabled: {
    opacity: 0.35,
  },
  stepBtnText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 17,
  },
  scaleText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
    minWidth: 36,
    textAlign: 'center',
  },
  visBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.md,
    backgroundColor: colors.panelAlt,
    borderWidth: 1,
    borderColor: colors.green,
  },
  visBtnHidden: {
    borderColor: colors.red,
  },
  visBtnText: {
    color: colors.green,
    fontSize: 11,
    fontWeight: '700',
  },
  visBtnTextHidden: {
    color: colors.red,
  },
  editHintWrap: {
    position: 'absolute',
    bottom: 6,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  editHintText: {
    backgroundColor: 'rgba(11,15,22,0.82)',
    color: colors.textDim,
    fontSize: 10,
    fontWeight: '600',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  wheelControlsCard: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerLabel: {
    color: colors.textDim,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  modeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modeChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  modeText: {
    color: colors.textDim,
    fontSize: 11,
    fontWeight: '700',
  },
  modeTextActive: {
    color: '#fff',
  },
  toggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggleBtnActive: {
    borderColor: colors.green,
    backgroundColor: colors.panelAlt,
  },
  toggleText: {
    color: colors.textDim,
    fontSize: 11,
    fontWeight: '700',
  },
  toggleTextActive: {
    color: colors.green,
  },
  centerBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.md,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
  },
  centerBtnText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '600',
  },
  utilPanel: {
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 10,
  },
  utilRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  utilItem: {
    alignItems: 'center',
  },
  utilBtn: {
    borderWidth: 1.5,
  },
  utilBorderAmber: {
    borderColor: 'rgba(241,196,15,0.55)',
  },
  utilBorderRed: {
    borderColor: 'rgba(231,76,60,0.55)',
  },
  utilBorderBlue: {
    borderColor: 'rgba(47,129,247,0.65)',
  },
  utilLabel: {
    color: colors.textDim,
    fontSize: 8,
    marginTop: 4,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  gears: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.panel,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  hbWrap: {
    alignItems: 'center',
  },
  hbText: {
    fontSize: 15,
  },
  hbLabel: {
    color: colors.textDim,
    fontSize: 8,
    marginTop: 4,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
