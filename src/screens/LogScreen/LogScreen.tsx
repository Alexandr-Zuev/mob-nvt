import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Share,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../store/AppContext';
import { getTheme } from '../../theme';
import { FilterBar, FilterOption } from '../../components/FilterBar';
import { LogEntry } from '../../domain/entities/LogEntry';
import { LogRepository } from '../../data/database/Database';
import { formatDateTime } from '../../utils/formatters';

const logRepo = new LogRepository();

export const LogScreen: React.FC = () => {
  const app = useApp();
  const theme = getTheme(app.isDark);
  const insets = useSafeAreaInsets();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [filterLevel, setFilterLevel] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');

  useEffect(() => {
    loadLogs();
  }, [filterLevel, filterType]);

  const loadLogs = async () => {
    const filters: any = {};
    if (filterLevel !== 'all') filters.level = filterLevel;
    if (filterType !== 'all') filters.type = filterType;
    const data = await logRepo.getAll(filters);
    setLogs(data);
  };

  const levelOptions: FilterOption[] = [
    { key: 'all', label: 'Все', color: theme.accent },
    { key: 'info', label: 'Info', color: theme.success },
    { key: 'warn', label: 'Warn', color: theme.warning },
    { key: 'error', label: 'Error', color: theme.error },
  ];

  const typeOptions: FilterOption[] = [
    { key: 'all', label: 'Все типы' },
    { key: 'connection', label: 'Подключение' },
    { key: 'parsing', label: 'Парсинг' },
    { key: 'save', label: 'Сохранение' },
    { key: 'export', label: 'Экспорт' },
    { key: 'system', label: 'Система' },
  ];

  const levelColors: Record<string, string> = {
    info: theme.success,
    warn: theme.warning,
    error: theme.error,
  };

  const levelIcons: Record<string, string> = {
    info: '✅',
    warn: '⚠️',
    error: '❌',
  };

  const handleExport = async () => {
    const text = await app.exportLogs();
    if (!text) {
      Alert.alert('Пусто', 'Нет логов для экспорта');
      return;
    }

    await Share.share({
      message: text,
      title: 'Лог событий',
    });
  };

  const handleClear = () => {
    Alert.alert(
      'Очистить лог?',
      'Все записи лога будут удалены.',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Очистить',
          style: 'destructive',
          onPress: async () => {
            await app.clearLogs();
            setLogs([]);
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Лог событий</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={[styles.headerBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
            onPress={handleExport}
          >
            <Text style={[styles.headerBtnText, { color: theme.text }]}>📤</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.headerBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
            onPress={handleClear}
          >
            <Text style={[styles.headerBtnText, { color: theme.error }]}>🗑</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Filters */}
      <View style={styles.filters}>
        <FilterBar
          options={levelOptions}
          activeKey={filterLevel}
          onSelect={setFilterLevel}
          theme={theme}
        />
        <FilterBar
          options={typeOptions}
          activeKey={filterType}
          onSelect={setFilterType}
          theme={theme}
        />
      </View>

      {/* List */}
      <FlatList
        data={logs}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.listContent, { paddingBottom: Math.max(40, insets.bottom + 24 )}]}
        renderItem={({ item }) => {
          const color = levelColors[item.level] || theme.text;
          const icon = levelIcons[item.level] || 'ℹ️';

          return (
            <View style={[styles.logCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={styles.logHeader}>
                <Text style={styles.logIcon}>{icon}</Text>
                <Text style={[styles.logTime, { color: theme.textSecondary }]}>
                  {formatDateTime(item.timestamp)}
                </Text>
                <View style={[styles.logTypeBadge, { backgroundColor: color + '15' }]}>
                  <Text style={[styles.logTypeText, { color }]}>{item.type}</Text>
                </View>
              </View>
              <Text style={[styles.logMessage, { color: theme.text }]}>
                {item.message}
              </Text>
              {item.details && (
                <Text style={[styles.logDetails, { color: theme.textSecondary }]}>
                  {item.details}
                </Text>
              )}
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 40, marginBottom: 12 }}>📋</Text>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              Нет записей в логе
            </Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 8,
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  headerBtnText: {
    fontSize: 16,
  },
  filters: {
    paddingHorizontal: 20,
    marginBottom: 4,
  },
  listContent: {
    paddingHorizontal: 20,
  },
  logCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 6,
  },
  logHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  logIcon: {
    fontSize: 14,
  },
  logTime: {
    fontSize: 11,
    flex: 1,
  },
  logTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  logTypeText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  logMessage: {
    fontSize: 13,
    fontWeight: '500',
  },
  logDetails: {
    fontSize: 11,
    marginTop: 4,
    fontFamily: 'monospace',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 15,
    fontWeight: '600',
  },
});