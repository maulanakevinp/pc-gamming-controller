/**
 * PC Gaming Controller
 * Mengubah HP Android menjadi kontroler untuk PC.
 *
 * @format
 */

import React, { useCallback, useEffect, useState } from 'react';
import { NativeModules, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors } from './src/theme';
import { useControllerClient } from './src/net/ControllerClient';
import {
  createDefaultCalibration,
  DEFAULT_AXIS_CALIBRATION,
} from './src/utils/calibration';
import { createDefaultRacingLayout } from './src/utils/racingLayout';
import {
  loadRacingLayout,
  saveRacingLayout,
} from './src/utils/layoutStorage';
import { lockLandscape, lockPortrait } from './src/utils/orientation';
import HomeScreen from './src/screens/HomeScreen';
import ConnectScreen from './src/screens/ConnectScreen';
import CalibrationScreen from './src/screens/CalibrationScreen';
import GamepadScreen from './src/screens/GamepadScreen';
import RacingScreen from './src/screens/RacingScreen';
import FlightScreen from './src/screens/FlightScreen';
import ShooterScreen from './src/screens/ShooterScreen';
import TouchpadKeyboardScreen from './src/screens/TouchpadKeyboardScreen';

const SCREEN = {
  HOME: 'home',
  CONNECT: 'connect',
  CONTROLLER: 'controller',
  CALIBRATION: 'calibration',
};

function App() {
  const [screen, setScreen] = useState(SCREEN.HOME);
  const [returnScreen, setReturnScreen] = useState(SCREEN.HOME);
  const [template, setTemplate] = useState('gamepad');
  const [calibration, setCalibration] = useState(() =>
    createDefaultCalibration(),
  );
  const [racingLayout, setRacingLayout] = useState<Record<string, any>>(() =>
    createDefaultRacingLayout(),
  );

  const { client, status, connect, disconnect } = useControllerClient();

  useEffect(() => {
    if (!NativeModules?.LayoutStorage) {
      return undefined;
    }
    let cancelled = false;
    loadRacingLayout().then(loaded => {
      if (!cancelled) {
        setRacingLayout(loaded as Record<string, any>);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSaveRacingLayout = useCallback((nextLayout: Record<string, any>) => {
    setRacingLayout(nextLayout);
    saveRacingLayout(nextLayout);
  }, []);

  useEffect(() => {
    client?.setCalibration(calibration);
  }, [client, calibration]);

  useEffect(() => {
    if (screen === SCREEN.CONTROLLER && template === 'touchpad') {
      lockPortrait();
    } else {
      lockLandscape();
    }
  }, [screen, template]);

  const openTemplate = useCallback((id: string) => {
    setTemplate(id);
    setScreen(SCREEN.CONTROLLER);
  }, []);

  const resetInput = useCallback(() => {
    client?.update({
      lx: 0,
      ly: 0,
      rx: 0,
      ry: 0,
      lt: 0,
      rt: 0,
      steer: 0,
      buttons: {},
      dpad: { up: false, down: false, left: false, right: false },
    });
  }, [client]);

  const openCalibration = useCallback(
    (fromScreen: string) => {
      if (fromScreen === SCREEN.CONTROLLER) {
        resetInput();
      }
      setReturnScreen(fromScreen);
      setScreen(SCREEN.CALIBRATION);
    },
    [resetInput],
  );

  const updateCalibration = useCallback(
    (axisKey: string, patch: Record<string, number>) => {
      setCalibration((prev: Record<string, Record<string, number>>) => ({
        ...prev,
        [axisKey]: {
          ...(prev[axisKey] || DEFAULT_AXIS_CALIBRATION),
          ...patch,
        },
      }));
    },
    [],
  );

  const resetCalibration = useCallback((axisKey?: string) => {
    if (axisKey) {
      setCalibration((prev: Record<string, Record<string, number>>) => ({
        ...prev,
        [axisKey]: { ...DEFAULT_AXIS_CALIBRATION },
      }));
      return;
    }
    setCalibration(createDefaultCalibration());
  }, []);

  const commonControllerProps = {
    client,
    status,
    onOpenCalibration: () => openCalibration(SCREEN.CONTROLLER),
    onBack: () => {
      resetInput();
      setScreen(SCREEN.HOME);
    },
  };

  let content;
  switch (screen) {
    case SCREEN.CONNECT:
      content = (
        <ConnectScreen
          status={status}
          onConnect={connect}
          onDisconnect={disconnect}
          onBack={() => setScreen(SCREEN.HOME)}
        />
      );
      break;
    case SCREEN.CALIBRATION:
      content = (
        <CalibrationScreen
          status={status}
          settings={calibration}
          onChange={updateCalibration}
          onReset={resetCalibration}
          onBack={() => setScreen(returnScreen)}
        />
      );
      break;
    case SCREEN.CONTROLLER:
      if (template === 'racing') {
        content = (
          <RacingScreen
            {...commonControllerProps}
            layout={racingLayout}
            onSaveLayout={handleSaveRacingLayout}
          />
        );
      } else if (template === 'flight') {
        content = <FlightScreen {...commonControllerProps} />;
      } else if (template === 'shooter') {
        content = <ShooterScreen {...commonControllerProps} />;
      } else if (template === 'touchpad') {
        content = (
          <TouchpadKeyboardScreen
            client={client}
            status={status}
            onBack={commonControllerProps.onBack}
          />
        );
      } else {
        content = <GamepadScreen {...commonControllerProps} />;
      }
      break;
    case SCREEN.HOME:
    default:
      content = (
        <HomeScreen
          status={status}
          onSelectTemplate={openTemplate}
          onOpenCalibration={() => openCalibration(SCREEN.HOME)}
          onOpenSettings={() => setScreen(SCREEN.CONNECT)}
        />
      );
      break;
  }

  return (
    <View style={styles.root}>
      <SafeAreaProvider>
        <StatusBar hidden barStyle="light-content" />
        {content}
      </SafeAreaProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
});

export default App;
