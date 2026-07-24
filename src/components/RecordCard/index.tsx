import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { ThemeColors, protocolMeta, modeMeta, statusMeta } from '../../theme';
import { Weighing } from '../../domain/entities/Weighing';
import { formatTime, formatWeight } from '../../utils/formatters';

interface RecordCardProps {
  weighing: Weighing;
  theme: ThemeColors;
  onPress?: () => void;
}

export const RecordCard: React.FC<RecordCardProps> = ({ weighing, theme, onPress }) => {
  const proto = protocolMeta[weighing.protocol] || protocolMeta[0];
  const mode = modeMeta[weighing.mode] || modeMeta.manual;
  const status = statusMeta[weighing.status] || statusMeta.saved;

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: theme.surfaceLight, borderColor: theme.border }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {/* Status bar */}
      <View style={[styles.statusBar, { backgroundColor: status.color }]} />

      <View style={styles.content}>
        <View style={styles.left}>
          <Text style={[styles.time, { color: theme.textSecondary }]}>
            {formatTime(weighing.timestamp)}
          </Text>
          <Text style={[styles.weight, { color: theme.text }]}>
            {formatWeight(weighing.weight, weighing.unit)}
          </Text>
          {weighing.cargoName ? (
            <Text style={[styles.cargoName, { color: theme.text }]} numberOfLines={1}>
              {weighing.cargoName}
            </Text>
          ) : (
            <Text style={[styles.cargoName, { color: theme.textSecondary, fontStyle: 'italic' }]}>
              Без наименования
            </Text>
          )}
          <View style={styles.metaRow}>
            <Text style={styles.modeIcon}>{mode.icon}</Text>
            <Text style={[styles.modeText, { color: proto.color }]}>{proto.icon}</Text>
          </View>
        </View>
        <View style={styles.right}>
          <Text style={[styles.statusText, { color: status.color }]}>
            {status.label}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
    overflow: 'hidden',
  },
  statusBar: {
    width: 4,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 14,
  },
  left: {
    flex: 1,
  },
  time: {
    fontSize: 11,
    marginBottom: 2,
  },
  weight: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 2,
  },
  cargoName: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modeIcon: {
    fontSize: 12,
  },
  modeText: {
    fontSize: 12,
  },
  right: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
});