import { NativeModules } from 'react-native';

const native = NativeModules.ScreenOrientation;

/** Kunci orientasi layar ke portrait (vertikal). */
export function lockPortrait() {
  native?.lockPortrait?.();
}

/** Kembalikan orientasi layar ke sensorLandscape (horizontal). */
export function lockLandscape() {
  native?.lockLandscape?.();
}
