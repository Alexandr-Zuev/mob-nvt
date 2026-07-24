import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
} from 'react-native';
import { useSettings } from '../store/SettingsContext';
import { DataSourceType } from '../types';

const th = {
  dark: {
    bg: '#0B0F1A',
    surface: '#141927',
    surfaceLight: '#1A2035',
    text: '#FFFFFF',
    textSecondary: '#8892B0',
    border: '#1E2640',
  },
  light: {
    bg: '#F0F2F5',
    surface: '#FFFFFF',
    surfaceLight: '#F8F9FB',
    text: '#1A1A2E',
    textSecondary: '#6B7280',
    border: '#E5E7EB',
  },
};

export const SettingsScreen: React.FC = () => {
  const { settings, updateSettings, resetSettings } = useSettings();
  const isDark = settings.theme === 'dark';
  const t = isDark ? th.dark : th.light;

  const handleDataSourceChange = (value: DataSourceType) => {
    updateSettings({ dataSource: value });
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: t.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Theme */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: t.text }]}>
          Внешний вид
        </Text>
        <View style={[styles.settingItem, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Text style={[styles.settingLabel, { color: t.text }]}>
            Тёмная тема
          </Text>
          <Switch
            value={isDark}
            onValueChange={(v) => updateSettings({ theme: v ? 'dark' : 'light' })}
            trackColor={{ false: t.border, true: '#5C7CFA' }}
            thumbColor={isDark ? '#5C7CFA' : '#FFFFFF'}
          />
        </View>
      </View>

      {/* Notifications */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: t.text }]}>
          Уведомления
        </Text>
        <View style={[styles.settingItem, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Text style={[styles.settingLabel, { color: t.text }]}>
            Включить уведомления
          </Text>
          <Switch
            value={settings.notifications}
            onValueChange={(v) => updateSettings({ notifications: v })}
            trackColor={{ false: t.border, true: '#5C7CFA' }}
            thumbColor={settings.notifications ? '#5C7CFA' : '#FFFFFF'}
          />
        </View>
      </View>

      {/* Units */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: t.text }]}>
          Единицы измерения
        </Text>
        <View style={[styles.settingItem, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Text style={[styles.settingLabel, { color: t.text }]}>
            Килограммы (кг)
          </Text>
          <TouchableOpacity
            onPress={() => updateSettings({ unit: 'kg' })}
            style={[
              styles.radioButton,
              {
                borderColor: settings.unit === 'kg' ? '#5C7CFA' : t.border,
                backgroundColor: settings.unit === 'kg' ? '#5C7CFA' : 'transparent',
              },
            ]}
          >
            {settings.unit === 'kg' && (
              <View style={styles.radioInner} />
            )}
          </TouchableOpacity>
        </View>

        <View style={[styles.settingItem, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Text style={[styles.settingLabel, { color: t.text }]}>
            Тонны (т)
          </Text>
          <TouchableOpacity
            onPress={() => updateSettings({ unit: 't' })}
            style={[
              styles.radioButton,
              {
                borderColor: settings.unit === 't' ? '#5C7CFA' : t.border,
                backgroundColor: settings.unit === 't' ? '#5C7CFA' : 'transparent',
              },
            ]}
          >
            {settings.unit === 't' && (
              <View style={styles.radioInner} />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Data Source */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: t.text }]}>
          Источник данных
        </Text>
        
        <TouchableOpacity
          onPress={() => handleDataSourceChange('mock')}
          style={[
            styles.dataSourceItem,
            { 
              backgroundColor: settings.dataSource === 'mock' ? '#5C7CFA' : t.surfaceLight,
              borderColor: settings.dataSource === 'mock' ? '#5C7CFA' : t.border,
            },
          ]}
        >
          <View style={styles.dataSourceRow}>
            <Text style={[styles.settingLabel, { color: t.text }]}>Mock данные</Text>
            {settings.dataSource === 'mock' && (
              <Text style={[styles.checkmark, { color: '#5C7CFA' }]}>✓</Text>
            )}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleDataSourceChange('bluetooth')}
          style={[
            styles.dataSourceItem,
            { 
              backgroundColor: settings.dataSource === 'bluetooth' ? '#5C7CFA' : t.surfaceLight,
              borderColor: settings.dataSource === 'bluetooth' ? '#5C7CFA' : t.border,
            },
          ]}
        >
          <View style={styles.dataSourceRow}>
            <Text style={[styles.settingLabel, { color: t.text }]}>Bluetooth</Text>
            {settings.dataSource === 'bluetooth' && (
              <Text style={[styles.checkmark, { color: '#5C7CFA' }]}>✓</Text>
            )}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleDataSourceChange('wifi')}
          style={[
            styles.dataSourceItem,
            { 
              backgroundColor: settings.dataSource === 'wifi' ? '#5C7CFA' : t.surfaceLight,
              borderColor: settings.dataSource === 'wifi' ? '#5C7CFA' : t.border,
            },
          ]}
        >
          <View style={styles.dataSourceRow}>
            <Text style={[styles.settingLabel, { color: t.text }]}>WiFi (MQTT)</Text>
            {settings.dataSource === 'wifi' && (
              <Text style={[styles.checkmark, { color: '#5C7CFA' }]}>✓</Text>
            )}
          </View>
        </TouchableOpacity>
      </View>

      {/* Reset */}
      <View style={styles.section}>
        <TouchableOpacity
          style={[styles.resetButton, { backgroundColor: '#FF5252' }]}
          onPress={resetSettings}
        >
          <Text style={styles.resetButtonText}>Сбросить настройки</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  content: {
    padding: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 24,
    marginBottom: 16,
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
  },
  settingLabel: {
    fontSize: 16,
    flex: 1,
  },
  radioButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
  },
  resetButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  resetButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  dataSourceItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 2,
    borderColor: '#5C7CFA',
  },
  dataSourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkmark: {
    fontSize: 18,
    fontWeight: 'bold',
  },
});
