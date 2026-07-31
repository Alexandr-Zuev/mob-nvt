import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../store/AppContext';
import { getTheme, protocolMeta, modeMeta, statusMeta } from '../../theme';
import { ProtocolBadge } from '../../components/ProtocolBadge';
import { Weighing } from '../../domain/entities/Weighing';
import { formatWeight, formatDateTime } from '../../utils/formatters';

export const RecordDetailScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
  const app = useApp();
  const theme = getTheme(app.isDark);
  const insets = useSafeAreaInsets();
  const [record, setRecord] = useState<Weighing | null>(null);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editSender, setEditSender] = useState('');
  const [editReceiver, setEditReceiver] = useState('');
  const [editNotes, setEditNotes] = useState('');

  useEffect(() => {
    loadRecord();
  }, []);

  const loadRecord = async () => {
    const id = route.params?.id;
    if (!id) return;
    const r = await app.getWeighingById(id);
    if (r) {
      setRecord(r);
      setEditName(r.cargoName);
      setEditSender(r.sender);
      setEditReceiver(r.receiver);
      setEditNotes(r.notes);
    }
  };

  const handleSave = async () => {
    if (!record) return;
    const updated = {
      ...record,
      cargoName: editName,
      sender: editSender,
      receiver: editReceiver,
      notes: editNotes,
    };
    await app.updateWeighing(updated);
    setRecord(updated);
    setEditing(false);
  };

  const handleDelete = () => {
    Alert.alert(
      'Удалить запись?',
      'Это действие нельзя отменить.',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Удалить',
          style: 'destructive',
          onPress: async () => {
            if (record) {
              await app.deleteWeighing(record.id);
              navigation.goBack();
            }
          },
        },
      ]
    );
  };

  if (!record) {
    return (
      <View style={[styles.container, { backgroundColor: theme.bg, justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: theme.textSecondary }}>Запись не найдена</Text>
      </View>
    );
  }

  const proto = protocolMeta[record.protocol] || protocolMeta[0];
  const mode = modeMeta[record.mode] || modeMeta.manual;
  const status = statusMeta[record.status] || statusMeta.saved;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={[styles.content, { paddingBottom: Math.max(40, insets.bottom + 24 )}]}
      showsVerticalScrollIndicator={false}
    >
      {/* Weight Display */}
      <View style={styles.weightSection}>
        <View style={[styles.weightCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.weightValue, { color: theme.text }]}>
            {formatWeight(record.weight, record.unit)}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: status.color + '20' }]}>
            <Text style={[styles.statusBadgeText, { color: status.color }]}>
              {status.label}
            </Text>
          </View>
        </View>
      </View>

      {/* Meta Info */}
      <View style={[styles.metaCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.metaRow}>
          <Text style={styles.metaIcon}>📅</Text>
          <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>Дата:</Text>
          <Text style={[styles.metaValue, { color: theme.text }]}>
            {formatDateTime(record.timestamp)}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaIcon}>{mode.icon}</Text>
          <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>Режим:</Text>
          <Text style={[styles.metaValue, { color: theme.text }]}>{mode.label}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaIcon}>{proto.icon}</Text>
          <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>Протокол:</Text>
          <ProtocolBadge protocol={record.protocol} size="small" />
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaIcon}>📡</Text>
          <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>Устройство:</Text>
          <Text style={[styles.metaValue, { color: theme.text }]} numberOfLines={1}>
            {record.deviceName}
          </Text>
        </View>
      </View>

      {/* Editable Fields */}
      <View style={[styles.fieldsCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        {editing ? (
          <>
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Груз</Text>
              <TextInput
                style={[styles.fieldInput, { color: theme.text, borderColor: theme.border }]}
                value={editName}
                onChangeText={setEditName}
                placeholder="Наименование"
                placeholderTextColor={theme.textSecondary}
              />
            </View>
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Отправитель</Text>
              <TextInput
                style={[styles.fieldInput, { color: theme.text, borderColor: theme.border }]}
                value={editSender}
                onChangeText={setEditSender}
                placeholder="Отправитель"
                placeholderTextColor={theme.textSecondary}
              />
            </View>
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Получатель</Text>
              <TextInput
                style={[styles.fieldInput, { color: theme.text, borderColor: theme.border }]}
                value={editReceiver}
                onChangeText={setEditReceiver}
                placeholder="Получатель"
                placeholderTextColor={theme.textSecondary}
              />
            </View>
            <View style={styles.field}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Примечания</Text>
              <TextInput
                style={[styles.fieldInput, { color: theme.text, borderColor: theme.border }, styles.fieldMultiline]}
                value={editNotes}
                onChangeText={setEditNotes}
                placeholder="Примечания"
                placeholderTextColor={theme.textSecondary}
                multiline
              />
            </View>
            <View style={styles.editActions}>
              <TouchableOpacity
                style={[styles.editBtn, { backgroundColor: theme.success }]}
                onPress={handleSave}
              >
                <Text style={styles.editBtnText}>✓ Сохранить</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.editBtn, { backgroundColor: theme.border }]}
                onPress={() => setEditing(false)}
              >
                <Text style={[styles.editBtnText, { color: theme.text }]}>Отмена</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            <View style={styles.fieldDisplay}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Груз</Text>
              <Text style={[styles.fieldValue, { color: theme.text }]}>
                {record.cargoName || '—'}
              </Text>
            </View>
            <View style={styles.fieldDisplay}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Отправитель</Text>
              <Text style={[styles.fieldValue, { color: theme.text }]}>
                {record.sender || '—'}
              </Text>
            </View>
            <View style={styles.fieldDisplay}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Получатель</Text>
              <Text style={[styles.fieldValue, { color: theme.text }]}>
                {record.receiver || '—'}
              </Text>
            </View>
            <View style={styles.fieldDisplay}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Примечания</Text>
              <Text style={[styles.fieldValue, { color: theme.text }]}>
                {record.notes || '—'}
              </Text>
            </View>
          </>
        )}
      </View>

      {/* Raw Data */}
      {record.rawData && (
        <View style={[styles.rawDataCard, { backgroundColor: theme.surfaceLight, borderColor: theme.border }]}>
          <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Сырые данные</Text>
          <Text style={[styles.rawDataText, { color: theme.text }]}>
            {record.rawData}
          </Text>
        </View>
      )}

      {/* Actions */}
      {!editing && (
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: theme.accent }]}
            onPress={() => setEditing(true)}
          >
            <Text style={styles.actionBtnText}>✏ Редактировать</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: theme.error }]}
            onPress={handleDelete}
          >
            <Text style={styles.actionBtnText}>🗑 Удалить</Text>
          </TouchableOpacity>
        </View>
      )}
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
  weightSection: {
    marginTop: 12,
    marginBottom: 16,
  },
  weightCard: {
    alignItems: 'center',
    padding: 32,
    borderRadius: 16,
    borderWidth: 1,
  },
  weightValue: {
    fontSize: 42,
    fontWeight: '800',
    letterSpacing: -1,
  },
  statusBadge: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 12,
    marginTop: 8,
  },
  statusBadgeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  metaCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  metaIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  metaLabel: {
    fontSize: 14,
    width: 90,
  },
  metaValue: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  fieldsCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  field: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  fieldInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  fieldMultiline: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  fieldDisplay: {
    paddingVertical: 8,
  },
  fieldValue: {
    fontSize: 15,
    fontWeight: '500',
    marginTop: 2,
  },
  editActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  editBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  editBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  rawDataCard: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 16,
  },
  rawDataText: {
    fontSize: 13,
    fontFamily: 'monospace',
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});