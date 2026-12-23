import { NativeModules } from 'react-native';
import {
  createDefaultRacingLayout,
  sanitizeRacingLayout,
} from './racingLayout';

const RACING_LAYOUT_KEY = 'racing_layout_v1';

// Fallback penyimpanan in-memory bila modul native belum tersedia (mis. saat uji Jest).
let memoryCache = null;

function getNativeStorage() {
  return NativeModules?.LayoutStorage || null;
}

/**
 * Muat layout kustom Racing dari penyimpanan lokal (SharedPreferences di Android).
 * Selalu mengembalikan objek layout valid (fallback ke layout default).
 */
export async function loadRacingLayout() {
  const native = getNativeStorage();
  if (native && typeof native.getItem === 'function') {
    try {
      const raw = await native.getItem(RACING_LAYOUT_KEY);
      if (raw) {
        const parsed = sanitizeRacingLayout(JSON.parse(raw));
        memoryCache = parsed;
        return parsed;
      }
    } catch {
      // Abaikan JSON rusak / kegagalan baca, gunakan fallback aman.
    }
  }
  return memoryCache
    ? sanitizeRacingLayout(memoryCache)
    : createDefaultRacingLayout();
}

/**
 * Simpan layout kustom Racing ke penyimpanan lokal.
 */
export async function saveRacingLayout(layout) {
  const clean = sanitizeRacingLayout(layout);
  memoryCache = clean;
  const native = getNativeStorage();
  if (native && typeof native.setItem === 'function') {
    try {
      await native.setItem(RACING_LAYOUT_KEY, JSON.stringify(clean));
    } catch {
      // Tetap tersimpan di memoryCache untuk sesi berjalan.
    }
  }
  return clean;
}

/**
 * Hapus layout kustom tersimpan dan kembalikan layout bawaan.
 */
export async function clearRacingLayout() {
  const defaults = createDefaultRacingLayout();
  memoryCache = defaults;
  const native = getNativeStorage();
  if (native && typeof native.removeItem === 'function') {
    try {
      await native.removeItem(RACING_LAYOUT_KEY);
    } catch {
      // Abaikan bila gagal menghapus.
    }
  }
  return defaults;
}
