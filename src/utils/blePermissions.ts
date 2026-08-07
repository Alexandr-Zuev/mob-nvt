/**
 * Централизованная работа с BLE-разрешениями
 * Единая точка для всего приложения — устраняет дублирование
 */
import { Platform, PermissionsAndroid } from 'react-native';

const ANDROID_BLE_API = 31; // Android 12

/**
 * Запрашивает все необходимые BLE-разрешения для Android.
 * @returns true если все разрешения получены
 */
export const requestBlePermissions = async (): Promise<boolean> => {
  if (Platform.OS !== 'android' || Platform.Version < 23) return true;

  try {
    if (Platform.Version >= ANDROID_BLE_API) {
      // Android 12+ — нужны BLUETOOTH_SCAN, BLUETOOTH_CONNECT, ACCESS_FINE_LOCATION
      const result = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ]);

      const scanOk =
        result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
          PermissionsAndroid.RESULTS.GRANTED ||
        result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
          PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;
      const connectOk =
        result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
          PermissionsAndroid.RESULTS.GRANTED ||
        result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
          PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;
      const locationOk =
        result[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
          PermissionsAndroid.RESULTS.GRANTED ||
        result[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
          PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;

      return scanOk && connectOk && locationOk;
    } else {
      // Android < 12 — достаточно ACCESS_FINE_LOCATION
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Bluetooth Permission',
          message: 'App needs location permission to scan for Bluetooth devices',
          buttonPositive: 'OK',
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }
  } catch (err) {
    console.error('[BLE] Permission error:', err);
    return false;
  }
};

/**
 * Проверяет, даны ли разрешения (не запрашивает заново)
 */
export const checkBlePermissions = async (): Promise<boolean> => {
  if (Platform.OS !== 'android' || Platform.Version < 23) return true;

  try {
    if (Platform.Version >= ANDROID_BLE_API) {
      const results = await PermissionsAndroid.checkMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ]);
      return Object.values(results).every(v => v);
    } else {
      return await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    }
  } catch {
    return false;
  }
};
