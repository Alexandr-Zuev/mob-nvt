import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../store/AppContext';
import { getTheme } from '../theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WeighingScreen } from '../screens/WeighingScreen/WeighingScreen';
import { JournalScreen } from '../screens/JournalScreen/JournalScreen';
import { RecordDetailScreen } from '../screens/RecordDetailScreen/RecordDetailScreen';
import { SettingsScreen } from '../screens/SettingsScreen/SettingsScreen';
import { ExportScreen } from '../screens/ExportScreen/ExportScreen';
import { LogScreen } from '../screens/LogScreen/LogScreen';
import { BluetoothDeviceListScreen } from '../screens/BluetoothDeviceListScreen/BluetoothDeviceListScreen';

export type RootTabParamList = {
  Weighing: undefined;
  Journal: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Main: undefined;
  RecordDetail: { id: string };
  Export: undefined;
  Log: undefined;
  BluetoothDeviceList: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

const tabIcons: Record<string, { focused: string; unfocused: string }> = {
  Weighing: { focused: 'speedometer', unfocused: 'speedometer-outline' },
  Journal: { focused: 'list', unfocused: 'list-outline' },
  Settings: { focused: 'settings', unfocused: 'settings-outline' },
};

const MainTabs: React.FC = () => {
  const app = useApp();
  const theme = getTheme(app.isDark);
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          const icon = tabIcons[route.name];
          const name = (focused && icon?.focused) || icon?.unfocused || 'help-circle-outline';
          return <Ionicons name={name as any} size={size} color={color} />;
        },
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
          borderTopWidth: 0.5,
          paddingTop: 8,
          paddingBottom: insets.bottom > 0 ? insets.bottom + 8 : 8,
          height: 60 + Math.max(0, insets.bottom - 20),
        },
        headerShown: false,
      })}
    >
      <Tab.Screen name="Weighing" component={WeighingScreen} options={{ tabBarLabel: 'Взвешивание' }} />
      <Tab.Screen name="Journal" component={JournalScreen} options={{ tabBarLabel: 'Журнал' }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ tabBarLabel: 'Настройки' }} />
    </Tab.Navigator>
  );
};

export const AppNavigator: React.FC = () => {
  const app = useApp();
  const theme = getTheme(app.isDark);

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: theme.bg,
        },
        headerTitleStyle: {
          color: theme.text,
          fontWeight: '700',
          fontSize: 18,
        },
        headerTintColor: theme.accent,
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen
        name="RecordDetail"
        component={RecordDetailScreen}
        options={{ title: 'Запись' }}
      />
      <Stack.Screen
        name="Export"
        component={ExportScreen}
        options={{ title: 'Экспорт' }}
      />
      <Stack.Screen
        name="Log"
        component={LogScreen}
        options={{ title: 'Лог событий' }}
      />
      <Stack.Screen
        name="BluetoothDeviceList"
        component={BluetoothDeviceListScreen}
        options={{ title: 'Подключение устройства' }}
      />
    </Stack.Navigator>
  );
};

