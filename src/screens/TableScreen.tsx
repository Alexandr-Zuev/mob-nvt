import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useCargo } from '../hooks/useCargo';
import { useSettings } from '../store/SettingsContext';
import { CargoItem, CargoStatus } from '../types';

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

const statusColors: Record<CargoStatus, string> = {
  normal: '#00E5A0',
  warning: '#FFB300',
  overload: '#FF5252',
};

const statusLabels: Record<CargoStatus, string> = {
  normal: 'Норма',
  warning: 'Внимание',
  overload: 'Перегруз',
};

type SortField = 'weight' | 'date';
type SortOrder = 'asc' | 'desc';

export const TableScreen: React.FC = () => {
  const { settings } = useSettings();
  const isDark = settings.theme === 'dark';
  const t = isDark ? th.dark : th.light;
  const { data: cargoItems, isLoading, isError, refetch } = useCargo();

  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [filterStatus, setFilterStatus] = useState<CargoStatus | 'all'>('all');

  const filteredAndSorted = useMemo(() => {
    let result = [...cargoItems];

    if (filterStatus !== 'all') {
      result = result.filter((item) => item.status === filterStatus);
    }

    result.sort((a, b) => {
      let comparison = 0;
      if (sortField === 'weight') {
        comparison = a.weight - b.weight;
      } else {
        comparison = new Date(a.date).getTime() - new Date(b.date).getTime();
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return result;
  }, [cargoItems, sortField, sortOrder, filterStatus]);

  const handleSortToggle = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: t.bg }]}>
        <Text style={[styles.loadingText, { color: t.textSecondary }]}>
          Загрузка данных...
        </Text>
      </View>
    );
  }

  if (isError) {
    return (
      <View style={[styles.container, { backgroundColor: t.bg }]}>
        <Text style={[styles.errorText, { color: '#FF5252' }]}>
          Ошибка загрузки данных
        </Text>
        <TouchableOpacity onPress={() => refetch()}>
          <Text style={[styles.retryText, { color: '#5C7CFA' }]}>
            Повторить
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: t.bg }]}>
      {/* Filters */}
      <View style={styles.filterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {(['all', 'normal', 'warning', 'overload'] as const).map((status) => {
            const isActive = filterStatus === status;
            const bgColor = isActive
              ? status === 'all'
                ? '#5C7CFA'
                : status === 'normal'
                ? '#00E5A0'
                : status === 'warning'
                ? '#FFB300'
                : '#FF5252'
              : t.surface;
            return (
              <TouchableOpacity
                key={status}
                style={[styles.filterButton, { backgroundColor: bgColor }]}
                onPress={() => setFilterStatus(status)}
              >
                <Text style={[styles.filterButtonText, { color: isActive ? '#FFFFFF' : t.text }]}>
                  {status === 'all' ? 'Все' : statusLabels[status]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Sort */}
      <View style={styles.sortContainer}>
        <TouchableOpacity
          style={[styles.sortButton, { backgroundColor: t.surface }]}
          onPress={() => handleSortToggle('weight')}
        >
          <Text style={[styles.sortButtonText, { color: t.text }]}>
            По весу {sortField === 'weight' && (sortOrder === 'asc' ? ' ↑' : ' ↓')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.sortButton, { backgroundColor: t.surface }]}
          onPress={() => handleSortToggle('date')}
        >
          <Text style={[styles.sortButtonText, { color: t.text }]}>
            По дате {sortField === 'date' && (sortOrder === 'asc' ? ' ↑' : ' ↓')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* List */}
      <FlatList
        data={filteredAndSorted}
        renderItem={({ item }) => <TableCargoCard item={item} t={t} />}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={refetch}
            tintColor="#5C7CFA"
          />
        }
        ListEmptyComponent={
          <Text style={[styles.emptyText, { color: t.textSecondary }]}>
            Нет данных для отображения
          </Text>
        }
      />
    </View>
  );
};

/* ─── Table Cargo Card ─── */
const TableCargoCard: React.FC<{ item: CargoItem; t: typeof th.dark }> = ({ item, t }) => {
  return (
    <View style={[styles.tableCard, { backgroundColor: t.surfaceLight, borderColor: t.border }]}>
      <View style={styles.tableCardLeft}>
        <View style={[styles.statusDot, { backgroundColor: statusColors[item.status] }]} />
        <View style={styles.tableCardInfo}>
          <Text style={[styles.tableCardName, { color: t.text }]}>{item.name}</Text>
          <Text style={[styles.tableCardDate, { color: t.textSecondary }]}>
            {new Date(item.date).toLocaleDateString('ru-RU', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </Text>
        </View>
      </View>
      <View style={styles.tableCardRight}>
        <Text style={[styles.tableCardWeight, { color: t.text }]}>
          {item.weight} кг
        </Text>
        <Text style={[styles.tableCardStatus, { color: statusColors[item.status] }]}>
          {statusLabels[item.status]}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 40,
  },
  errorText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  retryText: {
    fontSize: 16,
    textDecorationLine: 'underline',
    textAlign: 'center',
  },
  filterContainer: {
    padding: 12,
  },
  filterScroll: {
    paddingHorizontal: 4,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  sortContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  sortButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    marginRight: 8,
    alignItems: 'center',
  },
  sortButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  listContent: {
    padding: 12,
  },
  emptyText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 40,
  },
  tableCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  tableCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  tableCardInfo: {
    gap: 2,
  },
  tableCardName: {
    fontSize: 15,
    fontWeight: '600',
  },
  tableCardDate: {
    fontSize: 12,
  },
  tableCardRight: {
    alignItems: 'flex-end',
  },
  tableCardWeight: {
    fontSize: 16,
    fontWeight: '700',
  },
  tableCardStatus: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
});
