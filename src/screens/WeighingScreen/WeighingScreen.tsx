import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  SafeAreaView,
  TextInput,
  ScrollView,
} from 'react-native';
import { Svg, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useNavigation } from '@react-navigation/native';
import { useApp } from '../../store/AppContext';
import { getTheme } from '../../theme';
import { WeighingMode } from '../../domain/entities/Weighing';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CIRCLE_SIZE = SCREEN_WIDTH * 0.72;
const RING_THICKNESS = 18;
const INNER_CIRCLE = CIRCLE_SIZE - RING_THICKNESS;
const MAX_WEIGHT = 100;

export const WeighingScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const app = useApp();
  const theme = getTheme(app.isDark);
  const intervalRef = useRef<any>(null);

  const [cargoName, setCargoName] = useState('');
  const [sender, setSender] = useState('');
  const [receiver, setReceiver] = useState('');
  const [notes, setNotes] = useState('');
  const [savedWeight, setSavedWeight] = useState<number | null>(null);

  const isConnected = app.connectionStatus === 'connected';
  const isStable = app.isStable;
  const currentWeight = app.currentWeight || 0;
  const isManual = app.mode === 'manual';

  const canSave = isManual
    ? (currentWeight > 0 && isConnected)
    : (currentWeight > 0 && isConnected && isStable);

  const doSave = async () => {
    if (!canSave || app.isSaving) return;
    const result = await app.saveWeighing({
      cargoName,
      sender,
      receiver,
      notes,
    });
    if (result) {
      setSavedWeight(result.weight);
      if (app.settings.autoClearFields) {
        setCargoName('');
        setSender('');
        setReceiver('');
        setNotes('');
      }
    }
  };

  useEffect(() => {
    if (app.mode === 'interval' && app.connectionStatus === 'connected') {
      intervalRef.current = setInterval(() => {
        if (app.isStable && app.currentWeight > 0) {
          doSave();
        }
      }, app.settings.autoSaveInterval * 1000);
    }
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [app.mode, app.connectionStatus, app.isStable, app.currentWeight, app.settings.autoSaveInterval]);

  useEffect(() => {
    if (app.mode === 'auto' && app.isStable && app.currentWeight > 0 && !app.isSaving) {
      doSave();
    }
  }, [app.isStable, app.mode]);

  const handleModeChange = (mode: WeighingMode) => {
    app.setMode(mode);
  };

  const handleDisconnect = () => {
    app.disconnectDevice();
  };

  const handleConnect = async () => {
    const device = {
      id: 'mock-scale-001',
      name: 'Весы (Симуляция)',
      type: 'ble' as const,
      isConnected: false,
      isFavorite: false,
    };
    await app.connectDevice(device);
  };

  const saveBtnLabel = !isConnected
    ? 'Подключите весы'
    : !canSave
      ? (isManual ? 'Ожидание данных...' : 'Ожидание стабилизации...')
      : 'Сохранить вес';

  const percentage = Math.min((currentWeight / MAX_WEIGHT) * 100, 100);
  const radius = CIRCLE_SIZE / 2 - RING_THICKNESS / 2;
  const circumference = 2 * Math.PI * radius;

  // Цвет кольца: серый (не подключено), синий (подключено, нестабильно), зелёный (стабильно)
  const ringColor = !isConnected
    ? '#9CA3AF'
    : isStable
      ? '#22C55E'
      : '#3B82F6';

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator
        keyboardShouldPersistTaps="handled"
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <Text style={styles.title}>Весы</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Settings')}>
            <Text style={styles.settingsIcon}>⚙</Text>
          </TouchableOpacity>
        </View>

        {/* Connection status */}
        <View style={styles.connectionRow}>
          {isConnected ? (
            <>
              <View style={styles.connectionIndicator}>
                <View style={[styles.dot, { backgroundColor: '#22C55E' }]} />
                <Text style={styles.connectionText}>
                  Подключено: {app.connectedDevice?.name || 'Весы'}
                </Text>
              </View>
              <TouchableOpacity onPress={handleDisconnect} style={styles.disconnectBtn}>
                <Text style={styles.disconnectText}>Выкл</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity onPress={handleConnect} style={styles.connectBtn}>
              <Text style={styles.connectBtnText}>Подключить весы</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Circular indicator with weight inside */}
        <View style={styles.circleSection}>
          <Svg width={CIRCLE_SIZE} height={CIRCLE_SIZE}>
            {/* Background ring */}
            <Circle
              cx={CIRCLE_SIZE / 2}
              cy={CIRCLE_SIZE / 2}
              r={radius}
              fill="none"
              stroke="#E5E7EB"
              strokeWidth={RING_THICKNESS}
            />
            {/* Progress ring — всегда полный круг, цвет зависит от состояния */}
            <Circle
              cx={CIRCLE_SIZE / 2}
              cy={CIRCLE_SIZE / 2}
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth={RING_THICKNESS}
              strokeLinecap="round"
              rotation="-90"
              origin={`${CIRCLE_SIZE / 2}, ${CIRCLE_SIZE / 2}`}
            />
          </Svg>
          <View style={[styles.weightOverlay, { width: INNER_CIRCLE, height: INNER_CIRCLE }]}>
            <Text style={styles.weightValue}>
              {currentWeight.toFixed(1)}
            </Text>
            <Text style={styles.weightUnit}>kg</Text>
          </View>
        </View>

        {/* Stability indicator (скрыт в ручном режиме) */}
        {!isManual && (
          <View style={styles.stabilityRow}>
            <View style={[styles.stabilityDot, { backgroundColor: isStable ? '#22C55E' : '#9CA3AF' }]} />
            <Text style={[styles.stabilityText, { color: isStable ? '#22C55E' : '#9CA3AF' }]}>
              {isStable ? 'Стабильно ✓' : 'Измерение...'}
            </Text>
          </View>
        )}

        {/* Mode buttons */}
        <View style={styles.buttonsRow}>
          <TouchableOpacity
            style={[styles.modeBtn, app.mode === 'manual' && styles.modeBtnActive]}
            onPress={() => handleModeChange('manual')}
          >
            <Text style={[styles.modeBtnText, app.mode === 'manual' && styles.modeBtnTextActive]}>
              Ручной
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, app.mode === 'auto' && styles.modeBtnActive]}
            onPress={() => handleModeChange('auto')}
          >
            <Text style={[styles.modeBtnText, app.mode === 'auto' && styles.modeBtnTextActive]}>
              Авто
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, app.mode === 'interval' && styles.modeBtnActive]}
            onPress={() => handleModeChange('interval')}
          >
            <Text style={[styles.modeBtnText, app.mode === 'interval' && styles.modeBtnTextActive]}>
              Интервал
            </Text>
          </TouchableOpacity>
        </View>

        {/* Save button */}
        <TouchableOpacity
          style={[
            styles.saveBtn,
            !canSave && styles.saveBtnDisabled,
            canSave && styles.saveBtnActive,
          ]}
          onPress={doSave}
          disabled={!canSave}
        >
          <Text style={styles.saveBtnText}>{saveBtnLabel}</Text>
        </TouchableOpacity>

        {/* Поля данных груза — всегда видны под кнопкой */}
        <View style={[styles.detailsSection, { borderColor: theme.border }]}>
          <Text style={[styles.detailsTitle, { color: theme.text }]}>Данные груза</Text>

          {savedWeight !== null && (
            <View style={[styles.lastSavedInline, { backgroundColor: theme.surface + '50', borderColor: theme.border }]}>
              <Text style={[styles.lastSavedInlineText, { color: theme.textSecondary }]}>
                Последнее сохранение: {savedWeight} кг
              </Text>
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Название груза</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.border }]}
              value={cargoName}
              onChangeText={setCargoName}
              placeholder="Цемент М500"
              placeholderTextColor={theme.textSecondary}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Отправитель</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.border }]}
              value={sender}
              onChangeText={setSender}
              placeholder="Иванов"
              placeholderTextColor={theme.textSecondary}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Получатель</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.border }]}
              value={receiver}
              onChangeText={setReceiver}
              placeholder="Петров"
              placeholderTextColor={theme.textSecondary}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Примечания</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.border, height: 60 }]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Дополнительная информация"
              placeholderTextColor={theme.textSecondary}
              multiline
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 40,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1F2937',
    letterSpacing: -0.5,
  },
  settingsIcon: {
    fontSize: 24,
    color: '#6B7280',
  },
  connectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 16,
  },
  connectionIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  connectionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  disconnectBtn: {
    backgroundColor: '#374151',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  disconnectText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  connectBtn: {
    backgroundColor: '#22C55E',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  connectBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  weightSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    marginBottom: 16,
  },
  circleSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    position: 'relative',
  },
  weightOverlay: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  weightValue: {
    fontSize: 64,
    fontWeight: '800',
    color: '#1F2937',
    letterSpacing: -1,
    lineHeight: 72,
  },
  weightUnit: {
    fontSize: 20,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 4,
  },
  stabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 16,
  },
  stabilityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  stabilityText: {
    fontSize: 14,
    fontWeight: '600',
  },
  buttonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: '#3B82F6',
  },
  modeBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  modeBtnTextActive: {
    color: '#FFFFFF',
  },
  saveBtn: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveBtnActive: {
    backgroundColor: '#22C55E',
  },
  saveBtnDisabled: {
    backgroundColor: '#D1D5DB',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  detailsSection: {
    marginTop: 16,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  detailsTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  lastSavedInline: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    marginBottom: 12,
    alignItems: 'center',
  },
  lastSavedInlineText: {
    fontSize: 13,
    fontWeight: '600',
  },
  inputGroup: {
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  lastSaved: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    marginTop: 16,
    alignItems: 'center',
  },
  lastSavedText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
