import { CargoItem, CargoStatus, WeightSummary } from '../types';

// Mock cargo data
const MOCK_CARGO_DATA: CargoItem[] = [
  {
    id: '1',
    name: 'Электроника',
    weight: 150,
    date: '2024-01-15T10:30:00Z',
    status: 'normal',
  },
  {
    id: '2',
    name: 'Мебель',
    weight: 320,
    date: '2024-01-16T14:20:00Z',
    status: 'warning',
  },
  {
    id: '3',
    name: 'Продукты',
    weight: 85,
    date: '2024-01-17T09:15:00Z',
    status: 'normal',
  },
  {
    id: '4',
    name: 'Стройматериалы',
    weight: 500,
    date: '2024-01-18T11:45:00Z',
    status: 'overload',
  },
  {
    id: '5',
    name: 'Одежда',
    weight: 45,
    date: '2024-01-19T16:00:00Z',
    status: 'normal',
  },
];

// Simulate API delay
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Fetch all cargo items
export const fetchCargoItems = async (): Promise<CargoItem[]> => {
  await delay(800); // Simulate network delay
  return MOCK_CARGO_DATA;
};

// Calculate weight summary
export const calculateWeightSummary = (cargoItems: CargoItem[]): WeightSummary => {
  const totalWeight = cargoItems.reduce((sum, item) => sum + item.weight, 0);
  const limit = 1000; // Default limit in kg
  const percentage = Math.min((totalWeight / limit) * 100, 100);
  
  let status: CargoStatus = 'normal';
  if (percentage >= 90) {
    status = 'overload';
  } else if (percentage >= 70) {
    status = 'warning';
  }

  return {
    totalWeight,
    limit,
    percentage,
    status,
  };
};
