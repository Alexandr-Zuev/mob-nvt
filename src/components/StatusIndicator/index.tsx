import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { ThemeColors, connectionMeta } from '../../theme';
import { ConnectionStatus } from '../../store/scaleStore';

interface StatusIndicatorProps {
  status: ConnectionStatus;
  deviceName?: string;
  theme: ThemeColors;
  onPress?: () => void;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  status,
  deviceName,
  theme,
  onPress,
}) => {
  const meta = connectionMeta[status] || connectionMeta.disconnected;

  return (
    <TouchableOpacity
      style={[styles.container, { backgroundColor: meta.color + '15', borderColor: meta.color + '30' }]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.7}
    >
      <Text style={[styles.icon, { color: meta.color }]}>{meta.icon}</Text>
      <View style={styles.textContainer}>
        <Text style={[styles.statusText, { color: meta.color }]}>
          {meta.label}
        </Text>
        {deviceName && status === 'connected' && (
          <Text style={[styles.deviceName, { color: theme.textSecondary }]} numberOfLines={1}>
            {deviceName}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  icon: {
    fontSize: 16,
    marginRight: 8,
  },
  textContainer: {
    flex: 1,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '700',
  },
  deviceName: {
    fontSize: 11,
    marginTop: 1,
  },
});