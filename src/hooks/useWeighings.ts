import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useApp } from '../store/AppContext';
import { Weighing } from '../domain/entities/Weighing';

/**
 * Hook to fetch all weighings
 */
export function useAllWeighings() {
  const { getAllWeighings } = useApp();

  return useQuery<Weighing[], Error>({
    queryKey: ['weighings', 'all'],
    queryFn: getAllWeighings,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Hook to fetch filtered weighings
 */
export function useFilteredWeighings(filters: Record<string, any>) {
  const { getFilteredWeighings } = useApp();

  return useQuery<Weighing[], Error>({
    queryKey: ['weighings', 'filtered', filters],
    queryFn: () => getFilteredWeighings(filters),
    enabled: Object.keys(filters).length > 0,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch a single weighing by ID
 */
export function useWeighingById(id: string | null) {
  const { getWeighingById } = useApp();

  return useQuery<Weighing | null, Error>({
    queryKey: ['weighings', 'byId', id],
    queryFn: () => getWeighingById(id!),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to get total weight with optional date filters
 */
export function useTotalWeight(filters?: { dateFrom?: number; dateTo?: number }) {
  const { getTotalWeight } = useApp();

  return useQuery<number, Error>({
    queryKey: ['weighings', 'totalWeight', filters],
    queryFn: () => getTotalWeight(filters),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to get weighing count
 */
export function useWeighingCount() {
  const { getWeighingCount } = useApp();

  return useQuery<number, Error>({
    queryKey: ['weighings', 'count'],
    queryFn: getWeighingCount,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

/**
 * Mutation hook for creating a weighing
 */
export function useCreateWeighing() {
  const { saveWeighing } = useApp();
  const queryClient = useQueryClient();

  return useMutation<Weighing | null, Error, Parameters<typeof saveWeighing>[0]>({
    mutationFn: saveWeighing,
    onSuccess: () => {
      // Invalidate and refetch weighings queries
      queryClient.invalidateQueries({ queryKey: ['weighings'] });
    },
  });
}

/**
 * Mutation hook for updating a weighing
 */
export function useUpdateWeighing() {
  const { updateWeighing } = useApp();
  const queryClient = useQueryClient();

  return useMutation<void, Error, Weighing>({
    mutationFn: updateWeighing,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['weighings'] });
      queryClient.setQueryData(['weighings', 'byId', variables.id], variables);
    },
  });
}

/**
 * Mutation hook for deleting a weighing
 */
export function useDeleteWeighing() {
  const { deleteWeighing } = useApp();
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: deleteWeighing,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weighings'] });
    },
  });
}

/**
 * Mutation hook for deleting all weighings
 */
export function useDeleteAllWeighings() {
  const { deleteAllWeighings } = useApp();
  const queryClient = useQueryClient();

  return useMutation<void, Error>({
    mutationFn: deleteAllWeighings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weighings'] });
    },
  });
}
