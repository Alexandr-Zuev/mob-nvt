/**
 * App permissions - requested once at app startup.
 *
 * Runtime (dangerous) permissions requested explicitly:
 *  - ACCESS_FINE_LOCATION   - geolocation; required on Android 6-12 to read Wi-Fi network info (SSID/BSSID)
 *  - ACCESS_COARSE_LOCATION - geolocation fallback for older devices
 *  - NEARBY_WIFI_DEVICES    - required on Android 13+ instead of location for Wi-Fi info
 *  - POST_NOTIFICATIONS     - required on Android 13+ for weigh-save notifications
 *  - WRITE_EXTERNAL_STORAGE - saving PDF/CSV exports on Android 12 and below
 *  - READ_EXTERNAL_STORAGE  - reading exported files on Android 12 and below
 *
 * Normal permissions (INTERNET, ACCESS_NETWORK_STATE, ACCESS_WIFI_STATE)
 * are granted automatically at install time and need no runtime request.
 */

import { Platform, PermissionsAndroid, Linking, Alert } from 'react-native';

const ANDROID_TIRAMISU = 33; // Android 13
const ANDROID_S = 31;        // Android 12

interface PermissionRequest {
  permission: string;
  title: string;
  message: string;
}

function buildPermissionList(): PermissionRequest[] {
  const androidVersion = Number(Platform.Version);
  const list: PermissionRequest[] = [
    {
      permission: PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      title: 'Доступ к геолокации',
      message:
        'Приложению нужен доступ к местоположению для определения Wi-Fi сети и подключения к весам ESP8266.',
    },
    {
      permission: PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
      title: 'Доступ к геолокации',
      message:
        'Приложению нужен доступ к приблизительному местоположению для работы с Wi-Fi весами.',
    },
  ];

  if (androidVersion >= ANDROID_TIRAMISU) {
    list.push({
      permission: PermissionsAndroid.PERMISSIONS.NEARBY_WIFI_DEVICES,
      title: 'Доступ к Wi-Fi устройствам',
      message:
        'Приложению нужен доступ к устройствам поблизости для поиска и подключения к весам по Wi-Fi.',
    });
    list.push({
      permission: (PermissionsAndroid.PERMISSIONS as any).POST_NOTIFICATIONS,
      title: 'Уведомления',
      message:
        'Приложению нужно разрешение на уведомления о сохранении результатов взвешивания.',
    });
  }

  if (androidVersion <= ANDROID_S + 1) {
    // Android 12 and below: storage permissions for PDF/CSV export
    list.push({
      permission: PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
      title: 'Доступ к хранилищу',
      message:
        'Приложению нужно разрешение на сохранение экспортируемых отчётов (PDF, CSV) в память устройства.',
    });
    list.push({
      permission: PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
      title: 'Доступ к хранилищу',
      message:
        'Приложению нужно разрешение на чтение экспортированных файлов из памяти устройства.',
    });
  }

  return list;
}

/**
 * Requests all runtime permissions needed by the app.
 * Safe to call multiple times - already granted permissions resolve instantly.
 * Shows rationale dialogs for each permission group.
 */
export async function requestAppPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  try {
    const requests = buildPermissionList();

    const results = await Promise.all(
      requests.map(async ({ permission, title, message }) => {
        try {
          return await PermissionsAndroid.request(permission as any, {
            title,
            message,
            buttonPositive: 'Разрешить',
            buttonNegative: 'Отмена',
          });
        } catch {
          return PermissionsAndroid.RESULTS.UNAVAILABLE;
        }
      })
    );

    const grantedCount = results.filter(
      (v) => v === PermissionsAndroid.RESULTS.GRANTED
    ).length;

    console.log(
      `[Permissions] Granted ${grantedCount}/${requests.length}`
    );

    return results.every(
      (v) =>
        v === PermissionsAndroid.RESULTS.GRANTED ||
        v === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
    );
  } catch (err) {
    console.error('[Permissions] Request error:', err);
    return false;
  }
}

/**
 * Shows a dialog directing the user to app settings
 * when permissions were permanently denied.
 */
export function showPermissionSettingsDialog() {
  Alert.alert(
    'Необходимы разрешения',
    'Приложению нужны разрешения на геолокацию, Wi-Fi, уведомления и хранилище для полноценной работы. Откройте настройки и выдайте разрешения вручную.',
    [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Открыть настройки',
        onPress: () => Linking.openSettings(),
      },
    ]
  );
}
