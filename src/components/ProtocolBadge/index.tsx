import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { protocolMeta } from '../../theme';

interface ProtocolBadgeProps {
  protocol: number;
  size?: 'small' | 'medium';
}

export const ProtocolBadge: React.FC<ProtocolBadgeProps> = ({ protocol, size = 'medium' }) => {
  const meta = protocolMeta[protocol] || protocolMeta[0];

  return (
    <View style={[styles.container, { backgroundColor: meta.color + '18' }, sizeStyles[size]]}>
      <Text style={styles.icon}>{meta.icon}</Text>
      <Text style={[styles.text, { color: meta.color }]}>{meta.name}</Text>
    </View>
  );
};

const sizeStyles = {
  small: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  medium: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
  },
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    fontSize: 12,
    marginRight: 4,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});