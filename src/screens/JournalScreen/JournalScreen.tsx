import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  TextInput,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../store/AppContext';
import { getTheme } from '../../theme';
import { RecordCard } from '../../components/RecordCard';
import { FilterBar, FilterOption } from '../../components/FilterBar';
import { Weighing } from '../../domain/entities/Weighing';
import { formatWeight, getStartOfDay, getStartOfWeek, getStartOfMonth } from '../../utils/formatters';

type DateFilter = 'all' | 'today' | 'week' | 'month';

export const JournalScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const app = useApp();
  const theme = getTheme(app.isDark);
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(80, insets.bottom + 40);
  const [records, setRecords] = useState<Weighing[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [search, setSearch] = useState('');
  const [totalWeight, setTotalWeight] = useState(0);
  const [count, setCount] = useState(0);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    const filters: any = {};

    if (dateFilter === 'today') filters.dateFrom = getStartOfDay();
    else if (dateFilter === 'week') filters.dateFrom = getStartOfWeek();
    else if (dateFilter === 'month') filters.dateFrom = getStartOfMonth();

    if (search) filters.search = search;

    const data = await app.getFilteredWeighings(filters);
    setRecords(data);

    const total = await app.getTotalWeight(
      filters.dateFrom ? { dateFrom: filters.dateFrom } : undefined
    );
    setTotalWeight(total);
    setCount(data.length);
    setLoading(false);
  }, [dateFilter, search]);

useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  // Автообновление при переходе на вкладку (только если экран уже был смонтирован)
  const isFirstRender = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (isFirstRender.current) {
        isFirstRender.current = false;
        return;
      }
      loadRecords();
    }, [loadRecords])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadRecords();
    setRefreshing(false);
  };

  const dateOptions: FilterOption[] = [
    { key: 'all', label: 'Всё' },
    { key: 'today', label: 'Сегодня' },
    { key: 'week', label: 'Неделя' },
    { key: 'month', label: 'Месяц' },
  ];

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>
          Журнал
        </Text>
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <TextInput
          style={[styles.searchInput, { color: theme.text, backgroundColor: theme.surface, borderColor: theme.border }]}
          value={search}
          onChangeText={setSearch}
          placeholder="Поиск..."
          placeholderTextColor={theme.textSecondary}
        />
      </View>

      {/* Date Filter */}
      <FilterBar
        options={dateOptions}
        activeKey={dateFilter}
        onSelect={(k) => setDateFilter(k as DateFilter)}
        theme={theme}
      />

      {/* List */}
      <FlatList
        data={records}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.listContent, { paddingBottom: bottomPadding }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={theme.accent} />
        }
        renderItem={({ item }) => (
          <RecordCard
            weighing={item}
            theme={theme}
            onPress={() => navigation.navigate('RecordDetail', { id: item.id })}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              {loading ? 'Загрузка...' : 'Нет записей'}
            </Text>
          </View>
        }
      />

      {/* Bottom Bar */}
      <View style={[styles.bottomBar, { backgroundColor: theme.surface, borderTopColor: theme.border, paddingBottom: insets.bottom }]}>
        <View style={styles.statsLeft}>
          <Text style={[styles.statsText, { color: theme.textTertiary }]}>
            Всего: <Text style={{ color: theme.text, fontWeight: '600' }}>{count}</Text>
          </Text>
          <Text style={[styles.statsText, { color: theme.textTertiary }]}>
            Вес: <Text style={{ color: theme.text, fontWeight: '600' }}>{formatWeight(totalWeight, app.settings.unit)}</Text>
          </Text>
        </View>
        <View style={styles.statsRight}>
          <TouchableOpacity
            style={[styles.exportBtn, { backgroundColor: theme.accent }]}
            onPress={() => navigation.navigate('Export')}
          >
            <Text style={styles.exportBtnText}>Экспорт</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    marginTop: 8,
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  searchContainer: {
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
  },
  listContent: {
    paddingHorizontal: 16,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '500',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  statsLeft: {
    gap: 2,
  },
  statsText: {
    fontSize: 12,
  },
  statsRight: {},
  exportBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  exportBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '500',
  },
});