import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../store/AppContext';
import { getTheme } from '../../theme';
import { Weighing } from '../../domain/entities/Weighing';
import { formatWeight, formatDateTime, getStartOfDay, getStartOfMonth, getEndOfMonth } from '../../utils/formatters';

type ExportFormat = 'excel' | 'pdf' | 'csv';
type PeriodFilter = 'all' | 'today' | 'month' | 'custom';

export const ExportScreen: React.FC = () => {
  const app = useApp();
  const theme = getTheme(app.isDark);
  const insets = useSafeAreaInsets();
  const [format, setFormat] = useState<ExportFormat>('excel');
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [records, setRecords] = useState<Weighing[]>([]);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    loadRecords();
  }, [period]);

  const loadRecords = async () => {
    const filters: any = {};
    if (period === 'today') {
      filters.dateFrom = getStartOfDay();
    } else if (period === 'month') {
      filters.dateFrom = getStartOfMonth();
      filters.dateTo = getEndOfMonth();
    }
    const data = await app.getFilteredWeighings(filters);
    setRecords(data);
  };

  const handleExport = async () => {
    if (records.length === 0) {
      Alert.alert('Нет данных', 'Нет записей для экспорта за выбранный период');
      return;
    }

    setIsExporting(true);

    try {
      let content = '';
      let filename = '';
      let mimeType = '';

      if (format === 'csv' || format === 'excel') {
        // CSV format (Excel compatible)
        const headers = [
          'Дата',
          'Время',
          'Вес',
          'Ед. изм.',
          'Режим',
          'Груз',
          'Отправитель',
          'Получатель',
          'Примечания',
          'Протокол',
          'Устройство',
          'Статус',
        ];

        const rows = records.map((r) => [
          new Date(r.timestamp).toLocaleDateString('ru-RU'),
          new Date(r.timestamp).toLocaleTimeString('ru-RU'),
          r.weight.toString(),
          r.unit,
          r.mode,
          r.cargoName,
          r.sender,
          r.receiver,
          r.notes,
          `Протокол ${r.protocol}`,
          r.deviceName,
          r.status,
        ]);

        content = [headers, ...rows]
          .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
          .join('\n');

        filename = `Журнал_взвешивания_${new Date().toISOString().split('T')[0]}.csv`;
        mimeType = 'text/csv';
      } else if (format === 'pdf') {
        // Generate PDF-like text report
        const total = records.reduce((sum, r) => sum + r.weight, 0);

        content = `
АКТ ВЗВЕШИВАНИЯ
Дата формирования: ${formatDateTime(Date.now())}
Период: ${period === 'all' ? 'Все записи' : period === 'today' ? 'Сегодня' : 'Месяц'}
Всего записей: ${records.length}
Общий вес: ${formatWeight(total, app.settings.unit)}
Подпись: ${app.settings.exportSignature || '_______________'}

${'='.repeat(60)}

${records.map((r, i) =>
  `${i + 1}. ${formatDateTime(r.timestamp)}
   Вес: ${formatWeight(r.weight, r.unit)}
   Груз: ${r.cargoName || '—'}
   Отправитель: ${r.sender || '—'}
   Получатель: ${r.receiver || '—'}
   Протокол: ${r.protocol}
   Устройство: ${r.deviceName}`
).join('\n\n')}

${'='.repeat(60)}
${app.settings.exportSignature || ''}
        `.trim();

        filename = `Акт_взвешивания_${new Date().toISOString().split('T')[0]}.txt`;
        mimeType = 'text/plain';
      }

      // Use Share API
      await Share.share({
        message: content,
        title: filename,
      });

      await app.loadLogs(); // refresh logs
      Alert.alert('Готово', `Экспортировано записей: ${records.length}`);
    } catch (err) {
      Alert.alert('Ошибка', `Не удалось экспортировать: ${err}`);
    } finally {
      setIsExporting(false);
    }
  };

  const formatOptions: { key: ExportFormat; label: string; icon: string }[] = [
    { key: 'excel', label: 'Excel (.xlsx)', icon: '📊' },
    { key: 'pdf', label: 'PDF-акт', icon: '📄' },
    { key: 'csv', label: 'CSV (.csv)', icon: '📝' },
  ];

  const periodOptions: { key: PeriodFilter; label: string }[] = [
    { key: 'all', label: 'Все записи' },
    { key: 'today', label: 'Сегодня' },
    { key: 'month', label: 'Этот месяц' },
  ];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={[styles.content, { paddingBottom: Math.max(40, insets.bottom + 24 )}]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Экспорт</Text>
      </View>

      {/* Format */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Формат</Text>
        <View style={styles.formatRow}>
          {formatOptions.map((opt) => {
            const isActive = format === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[
                  styles.formatCard,
                  {
                    backgroundColor: isActive ? theme.accent + '15' : theme.surface,
                    borderColor: isActive ? theme.accent : theme.border,
                  },
                ]}
                onPress={() => setFormat(opt.key)}
              >
                <Text style={{ fontSize: 24, marginBottom: 6 }}>{opt.icon}</Text>
                <Text
                  style={[
                    styles.formatLabel,
                    { color: isActive ? theme.accent : theme.text },
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Period */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Период</Text>
        <View style={styles.periodRow}>
          {periodOptions.map((opt) => {
            const isActive = period === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[
                  styles.periodBtn,
                  {
                    backgroundColor: isActive ? theme.accent : theme.surface,
                    borderColor: isActive ? theme.accent : theme.border,
                  },
                ]}
                onPress={() => setPeriod(opt.key)}
              >
                <Text
                  style={[
                    styles.periodText,
                    { color: isActive ? '#FFFFFF' : theme.text },
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Preview */}
      <View style={[styles.previewCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.previewHeader}>
          <Text style={[styles.previewTitle, { color: theme.text }]}>Предпросмотр</Text>
          <Text style={[styles.previewCount, { color: theme.accent }]}>
            {records.length} зап.
          </Text>
        </View>

        {records.length === 0 ? (
          <Text style={[styles.previewEmpty, { color: theme.textSecondary }]}>
            Нет записей за выбранный период
          </Text>
        ) : (
          <View>
            {records.slice(0, 5).map((r) => (
              <View key={r.id} style={[styles.previewRow, { borderBottomColor: theme.border }]}>
                <Text style={[styles.previewDate, { color: theme.textSecondary }]}>
                  {new Date(r.timestamp).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })}
                </Text>
                <Text style={[styles.previewWeight, { color: theme.text }]}>
                  {formatWeight(r.weight, r.unit)}
                </Text>
                <Text style={[styles.previewCargo, { color: theme.textSecondary }]} numberOfLines={1}>
                  {r.cargoName || '—'}
                </Text>
              </View>
            ))}
            {records.length > 5 && (
              <Text style={[styles.previewMore, { color: theme.textSecondary }]}>
                ...и ещё {records.length - 5} записей
              </Text>
            )}
          </View>
        )}
      </View>

      {/* Export Button */}
      <TouchableOpacity
        style={[
          styles.exportBtn,
          {
            backgroundColor: records.length > 0 && !isExporting ? theme.accent : theme.border,
          },
        ]}
        onPress={handleExport}
        disabled={records.length === 0 || isExporting}
        activeOpacity={0.8}
      >
        <Text style={styles.exportBtnText}>
          {isExporting ? '⏳ Экспорт...' : `📤 Экспортировать (${records.length})`}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
  },
  header: {
    marginTop: 8,
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  formatRow: {
    flexDirection: 'row',
    gap: 8,
  },
  formatCard: {
    flex: 1,
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  formatLabel: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  periodRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  periodBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  periodText: {
    fontSize: 13,
    fontWeight: '600',
  },
  previewCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  previewTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  previewCount: {
    fontSize: 14,
    fontWeight: '700',
  },
  previewEmpty: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 16,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 12,
  },
  previewDate: {
    fontSize: 12,
    width: 50,
  },
  previewWeight: {
    fontSize: 14,
    fontWeight: '700',
    width: 80,
  },
  previewCargo: {
    fontSize: 13,
    flex: 1,
  },
  previewMore: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },
  exportBtn: {
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  exportBtnText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
});