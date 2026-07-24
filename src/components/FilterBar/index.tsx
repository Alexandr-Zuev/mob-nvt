import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { ThemeColors } from '../../theme';

export interface FilterOption {
  key: string;
  label: string;
  color?: string;
}

interface FilterBarProps {
  options: FilterOption[];
  activeKey: string;
  onSelect: (key: string) => void;
  theme: ThemeColors;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  options,
  activeKey,
  onSelect,
  theme,
}) => {
  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {options.map((opt) => {
          const isActive = activeKey === opt.key;
          const bgColor = isActive
            ? opt.color || theme.accent
            : theme.surface;
          const textColor = isActive ? '#FFFFFF' : theme.text;

          return (
            <TouchableOpacity
              key={opt.key}
              style={[styles.button, { backgroundColor: bgColor }]}
              onPress={() => onSelect(opt.key)}
              activeOpacity={0.7}
            >
              <Text style={[styles.buttonText, { color: textColor }]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 4,
  },
  scroll: {
    paddingHorizontal: 4,
  },
  button: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    marginRight: 8,
  },
  buttonText: {
    fontSize: 13,
    fontWeight: '600',
  },
});