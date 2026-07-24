import { useQuery } from '@tanstack/react-query';
import { fetchCargoItems, subscribeToUpdates, calculateWeightSummary } from '../api/dataApi';
import { useSettings } from '../store/SettingsContext';
import { useEffect } from 'react';
import { CargoItem, WeightSummary } from '../types';

// Hook for fetching cargo items
export const useCargo = () => {
  const { settings } = useSettings();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['cargo', settings.dataSource],
    queryFn: () => fetchCargoItems(settings.dataSource),
    refetchInterval: settings.dataSource === 'mock' ? false : 10000,
  });

  // Подписка на обновления в реальном времени
  useEffect(() => {
    if (settings.dataSource === 'mock') return;

    const unsubscribe = subscribeToUpdates(settings.dataSource, (newItem) => {
      // Обновляем данные в реальном времени
      // В реальном приложении нужно обновлять кэш
      console.log('Новые данные:', newItem);
    });

    return () => {
      unsubscribe?.();
    };
  }, [settings.dataSource]);

  return {
    data: data || [],
    isLoading,
    isError,
    error,
    refetch,
  };
};

// Hook for calculating weight summary
export const useWeightSummary = (cargoItems: CargoItem[] = []) => {
  const summary = calculateWeightSummary(cargoItems);
  return summary;
};

