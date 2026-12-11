import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

export function useDeviceBattery() {
  const [percent, setPercent] = useState<number | null>(null);
  const [lowPower, setLowPower] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let active = true;
    let levelVersion = 0;
    let powerVersion = 0;
    let cleanup = () => {};

    void (async () => {
      const battery = await import('expo-battery');
      if (!(await battery.isAvailableAsync()) || !active) return;

      function updateLevel(level: number) {
        setPercent(level >= 0 && level <= 1 ? Math.round(level * 100) : null);
      }

      function refresh() {
        const requestedLevel = ++levelVersion;
        const requestedPower = ++powerVersion;
        void battery.getBatteryLevelAsync().then((level) => {
          if (active && requestedLevel === levelVersion) updateLevel(level);
        }).catch(() => {});
        void battery.isLowPowerModeEnabledAsync().then((enabled) => {
          if (active && requestedPower === powerVersion) setLowPower(enabled);
        }).catch(() => {});
      }

      const levelSubscription = battery.addBatteryLevelListener(({ batteryLevel }) => {
        ++levelVersion;
        if (active) updateLevel(batteryLevel);
      });
      cleanup = () => levelSubscription.remove();

      const powerSubscription = battery.addLowPowerModeListener(({ lowPowerMode }) => {
        ++powerVersion;
        if (active) setLowPower(lowPowerMode);
      });
      cleanup = () => {
        levelSubscription.remove();
        powerSubscription.remove();
      };

      const appSubscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') refresh();
      });
      cleanup = () => {
        levelSubscription.remove();
        powerSubscription.remove();
        appSubscription.remove();
      };
      refresh();
    })().catch(() => {});

    return () => {
      active = false;
      cleanup();
    };
  }, []);

  return { percent, lowPower };
}
