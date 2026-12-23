/**
 * Utilitas state & geometri untuk kustomisasi layout layar Racing / Truck.
 *
 * Setiap elemen kontrol disimpan memakai koordinat pusat ternormalisasi
 * (`x`, `y` dalam rentang 0..1 terhadap ukuran canvas) serta `scale` (0.6..1.5)
 * dan `visible` (boolean), sehingga layout tetap proporsional di berbagai
 * ukuran layar HP maupun tablet.
 */

export const SCALE_MIN = 0.6;
export const SCALE_MAX = 1.5;
export const SCALE_STEP = 0.1;

export const RACING_LAYOUT_ITEMS = [
  { id: 'wheel', label: 'Setir' },
  { id: 'wheelControls', label: 'Panel Setir' },
  { id: 'dpad', label: 'D-Pad' },
  { id: 'brake', label: 'Pedal Rem' },
  { id: 'gas', label: 'Pedal Gas' },
  { id: 'utilities', label: 'Sein & Lampu' },
  { id: 'camera', label: 'Kamera' },
  { id: 'gears', label: 'Gigi & HB' },
];

export const RACING_LAYOUT_ITEM_MAP = RACING_LAYOUT_ITEMS.reduce((acc, item) => {
  acc[item.id] = item;
  return acc;
}, {});

/** Layout bawaan: setir di kiri, pengaturan & D-Pad di tengah, pedal & tombol di kanan. */
export function createDefaultRacingLayout() {
  return {
    wheel: { x: 0.17, y: 0.5, scale: 1, visible: true },
    wheelControls: { x: 0.45, y: 0.25, scale: 1, visible: true },
    dpad: { x: 0.45, y: 0.74, scale: 1, visible: true },
    brake: { x: 0.62, y: 0.28, scale: 1, visible: true },
    gas: { x: 0.72, y: 0.28, scale: 1, visible: true },
    utilities: { x: 0.89, y: 0.28, scale: 1, visible: true },
    camera: { x: 0.78, y: 0.64, scale: 1, visible: true },
    gears: { x: 0.78, y: 0.86, scale: 1, visible: true },
  };
}

/** Preset setir kanan (RHD / kidal): setir di kanan, pedal di kiri (rem tetap di kiri gas). */
export function createRightHandRacingLayout() {
  return {
    wheel: { x: 0.83, y: 0.5, scale: 1, visible: true },
    wheelControls: { x: 0.55, y: 0.25, scale: 1, visible: true },
    dpad: { x: 0.55, y: 0.74, scale: 1, visible: true },
    utilities: { x: 0.11, y: 0.28, scale: 1, visible: true },
    brake: { x: 0.28, y: 0.28, scale: 1, visible: true },
    gas: { x: 0.38, y: 0.28, scale: 1, visible: true },
    camera: { x: 0.22, y: 0.64, scale: 1, visible: true },
    gears: { x: 0.22, y: 0.86, scale: 1, visible: true },
  };
}

/** Batasi nilai angka ke rentang [min, max]. */
export function clampNumber(value, min, max) {
  if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
    return min;
  }
  return Math.max(min, Math.min(max, value));
}

/** Batasi skala ke rentang [SCALE_MIN, SCALE_MAX] dibulatkan 2 desimal. */
export function clampScale(scale) {
  const clamped = clampNumber(scale, SCALE_MIN, SCALE_MAX);
  return Math.round(clamped * 100) / 100;
}

/**
 * Validasi & normalisasi objek layout mentah (mis. hasil JSON.parse dari storage)
 * agar field yang hilang atau rusak selalu kembali ke nilai default aman.
 */
export function sanitizeRacingLayout(raw) {
  const defaults = createDefaultRacingLayout();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  const result = {};
  for (const { id } of RACING_LAYOUT_ITEMS) {
    const def = defaults[id];
    const src = raw[id];
    if (!src || typeof src !== 'object') {
      result[id] = { ...def };
      continue;
    }
    result[id] = {
      x:
        typeof src.x === 'number' && Number.isFinite(src.x)
          ? clampNumber(src.x, 0, 1)
          : def.x,
      y:
        typeof src.y === 'number' && Number.isFinite(src.y)
          ? clampNumber(src.y, 0, 1)
          : def.y,
      scale:
        typeof src.scale === 'number' && Number.isFinite(src.scale)
          ? clampScale(src.scale)
          : def.scale,
      visible: typeof src.visible === 'boolean' ? src.visible : def.visible,
    };
  }
  return result;
}

/**
 * Salin dalam (deep clone) layout agar perubahan draft tidak memutasi layout tersimpan.
 */
export function cloneRacingLayout(layout) {
  return sanitizeRacingLayout(layout);
}

/**
 * Batasi koordinat pusat ternormalisasi (x, y) agar seluruh kotak elemen
 * tetap berada di dalam batas canvas.
 */
export function clampItemPosition(x, y, itemW, itemH, canvasW, canvasH) {
  const safeCanvasW = Math.max(1, canvasW || 1);
  const safeCanvasH = Math.max(1, canvasH || 1);
  const halfFracX = Math.min(0.5, Math.max(0, (itemW || 0) / 2 / safeCanvasW));
  const halfFracY = Math.min(0.5, Math.max(0, (itemH || 0) / 2 / safeCanvasH));

  return {
    x: clampNumber(x, halfFracX, 1 - halfFracX),
    y: clampNumber(y, halfFracY, 1 - halfFracY),
  };
}

/**
 * Hitung koordinat piksel `{ left, top }` dari item ternormalisasi di dalam canvas.
 */
export function computeItemFrame(item, itemW, itemH, canvasW, canvasH) {
  const safeCanvasW = Math.max(1, canvasW || 1);
  const safeCanvasH = Math.max(1, canvasH || 1);
  const safeItemW = Math.max(0, itemW || 0);
  const safeItemH = Math.max(0, itemH || 0);

  const maxLeft = Math.max(0, safeCanvasW - safeItemW);
  const maxTop = Math.max(0, safeCanvasH - safeItemH);

  const rawLeft = item.x * safeCanvasW - safeItemW / 2;
  const rawTop = item.y * safeCanvasH - safeItemH / 2;

  return {
    left: Math.round(clampNumber(rawLeft, 0, maxLeft)),
    top: Math.round(clampNumber(rawTop, 0, maxTop)),
  };
}

/**
 * Update satu item pada layout secara imutabel.
 */
export function updateLayoutItem(layout, id, patch) {
  if (!RACING_LAYOUT_ITEM_MAP[id]) {
    return layout;
  }
  const current = layout[id] || createDefaultRacingLayout()[id];
  const next = {
    ...current,
    ...patch,
  };
  next.x = clampNumber(next.x, 0, 1);
  next.y = clampNumber(next.y, 0, 1);
  next.scale = clampScale(next.scale);
  next.visible = Boolean(next.visible);

  return {
    ...layout,
    [id]: next,
  };
}
