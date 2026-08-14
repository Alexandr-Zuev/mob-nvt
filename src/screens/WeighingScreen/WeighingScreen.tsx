import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Svg, Circle } from 'react-native-svg';
import { useNavigation } from '@react-navigation/native';
import { useApp } from '../../store/AppContext';
import { getTheme } from '../../theme';
import { WeighingMode } from '../../domain/entities/Weighing';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CIRCLE_SIZE = SCREEN_WIDTH * 0.72;
const RING_THICKNESS = 18;
const INNER_CIRCLE = CIRCLE_SIZE - RING_THICKNESS;

export const WeighingScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const app = useApp();
  const theme = getTheme(app.isDark);
  const intervalRef = useRef<any>(null);

  const [savedWeight, setSavedWeight] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isConnected = app.connectionStatus === 'connected';
  const isStable = app.isStable;
  const currentWeight = app.currentWeight || 0;
  const isManual = app.mode === 'manual';
  const bleError = app.lastError;

  const cargoName = app.cargoName;
  const sender = app.sender;
  const receiver = app.receiver;
  const notes = app.notes;

  const canSave = isManual
    ? currentWeight > 0 && isConnected
    : currentWeight > 0 && isConnected && isStable;

  // Сбрасываем savedWeight при изменении текущего веса
  useEffect(() => {
    if (savedWeight !== null && Math.abs(currentWeight - savedWeight) > 0.01) {
      setSavedWeight(null);
    }
  }, [currentWeight]);

  // Refs для стабильного доступа в колбэках
  const isStableRef = useRef(isStable);
  useEffect(() => { isStableRef.current = isStable; }, [isStable]);
  const currentWeightRef = useRef(currentWeight);
  useEffect(() => { currentWeightRef.current = currentWeight; }, [currentWeight]);
  const isConnectedRef = useRef(isConnected);
  useEffect(() => { isConnectedRef.current = isConnected; }, [isConnected]);
  const isManualRef = useRef(isManual);
  useEffect(() => { isManualRef.current = isManual; }, [isManual]);
  const isSavingRef = useRef(app.isSaving);
  useEffect(() => { isSavingRef.current = app.isSaving; }, [app.isSaving]);

  const doSave = useCallback(async () => {
    const canSaveNow = isManualRef.current
      ? currentWeightRef.current > 0 && isConnectedRef.current
      : currentWeightRef.current > 0 && isConnectedRef.current && isStableRef.current;
    if (!canSaveNow || isSavingRef.current) return;

    const result = await app.saveWeighing({
      cargoName: app.cargoName,
      sender: app.sender,
      receiver: app.receiver,
      notes: app.notes,
    });
    if (result) {
      setSavedWeight(result.weight);
      setErrorMessage(null);
    } else {
      setErrorMessage('Не удалось сохранить вес');
      setTimeout(() => setErrorMessage(null), 3000);
    }
  }, [app]);

  // Интервальный режим — используем refs, не пересоздаём интервал при каждом изменении веса
  useEffect(() => {
    if (app.mode === 'interval' && app.connectionStatus === 'connected') {
      intervalRef.current = setInterval(() => {
        if (isStableRef.current && currentWeightRef.current > 0) {
          doSave();
        }
      }, app.settings.autoSaveInterval * 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [app.mode, app.connectionStatus, app.settings.autoSaveInterval, doSave]);

  // Авто-режим — срабатывает только при переходе к стабильности (isStable: false -> true)
    const wasStableRef = useRef(false);
    useEffect(() => {
      const isNowStable = isStableRef.current;
      const wasStable = wasStableRef.current;
      wasStableRef.current = isNowStable;

      // Срабатываем только на переходе false -> true
      if (app.mode === 'auto' && isNowStable && !wasStable && currentWeightRef.current > 0 && !isSavingRef.current) {
        doSave();
      }
    }, [isStable, app.mode, doSave]);

  const handleModeChange = (mode: WeighingMode) => {
    app.setMode(mode);
  };

  const handleDisconnect = () => {
    app.disconnectDevice();
  };

  const handleConnect = () => {
    navigation.navigate('Settings');
  };

  const saveBtnLabel = !isConnected
    ? 'Подключите весы'
    : !canSave
      ? (isManual ? 'Ожидание данных...' : 'Ожидание стабилизации...')
      : 'Сохранить вес';

  const radius = CIRCLE_SIZE / 2 - RING_THICKNESS / 2;

  // Цвет кольца
  const ringColor = !isConnected
    ? theme.textTertiary
    : isStable
      ? theme.success
      : theme.accent;

  const scrollBottomPadding = Math.max(40, insets.bottom + 24);

  return (
    <KeyboardAvoidingView
      style={[styles.safeArea, { backgroundColor: theme.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: scrollBottomPadding }]}
        showsVerticalScrollIndicator
        keyboardShouldPersistTaps="handled"
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <Text style={[styles.title, { color: theme.text }]}>Весы</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Settings')}>
            <Text style={[styles.settingsIcon, { color: theme.textSecondary }]}>⚙</Text>
          </TouchableOpacity>
        </View>

        {/* Connection status */}
        <View style={[styles.connectionRow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {bleError ? (
            <View style={[styles.errorBanner, { backgroundColor: theme.error + '15', borderColor: theme.error + '30' }]}>
              <Text style={[styles.errorBannerText, { color: theme.error }]} numberOfLines={3}>
                ⚠️ {bleError}
              </Text>
              <TouchableOpacity
                style={styles.clearErrorBtn}
                onPress={() => app.clearError?.()}
              >
                <Text style={[styles.clearErrorText, { color: theme.textSecondary }]}>✕</Text>
              </TouchableOpacity>
            </View>
          ) : errorMessage ? (
            <View style={[styles.errorMessage, { backgroundColor: theme.error + '15', borderColor: theme.error + '30' }]}>
              <Text style={[styles.errorText, { color: theme.error }]}>{errorMessage}</Text>
            </View>
          ) : isConnected ? (
            <View style={styles.connectionIndicator}>
              <View style={[styles.dot, { backgroundColor: theme.success }]} />
              <Text style={[styles.connectionText, { color: theme.text }]}>
                Подключено: {app.connectedDevice?.name || 'Весы'}
              </Text>
              <TouchableOpacity onPress={handleDisconnect} style={[styles.disconnectBtn, { backgroundColor: theme.border }]}>
                <Text style={[styles.disconnectText, { color: theme.text }]}>Выкл</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={[styles.connectionText, { color: theme.textTertiary, textAlign: 'center', width: '100%' }]}>
              Подключение в настройках
            </Text>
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
              stroke={theme.border}
              strokeWidth={RING_THICKNESS}
            />
            {/* Progress ring */}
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
            <Text style={[styles.weightValue, { color: theme.text }]}>
              {currentWeight.toFixed(1)}
            </Text>
            <Text style={[styles.weightUnit, { color: theme.textSecondary }]}>kg</Text>
          </View>
        </View>

        {/* Mode buttons */}
        <View style={styles.buttonsRow}>
          <TouchableOpacity
            style={[styles.modeBtn, { backgroundColor: theme.surface, borderColor: theme.border }, app.mode === 'manual' && { backgroundColor: theme.accent, borderColor: theme.accent }]}
            onPress={() => handleModeChange('manual')}
          >
            <Text style={[styles.modeBtnText, { color: app.mode === 'manual' ? '#FFFFFF' : theme.textSecondary }]}>
              Ручной
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, { backgroundColor: theme.surface, borderColor: theme.border }, app.mode === 'auto' && { backgroundColor: theme.accent, borderColor: theme.accent }]}
            onPress={() => handleModeChange('auto')}
          >
            <Text style={[styles.modeBtnText, { color: app.mode === 'auto' ? '#FFFFFF' : theme.textSecondary }]}>
              Авто
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, { backgroundColor: theme.surface, borderColor: theme.border }, app.mode === 'interval' && { backgroundColor: theme.accent, borderColor: theme.accent }]}
            onPress={() => handleModeChange('interval')}
          >
            <Text style={[styles.modeBtnText, { color: app.mode === 'interval' ? '#FFFFFF' : theme.textSecondary }]}>
              Интервал
            </Text>
          </TouchableOpacity>
        </View>

        {/* Save button */}
        <TouchableOpacity
          style={[
            styles.saveBtn,
            { backgroundColor: canSave ? theme.success : theme.textTertiary },
          ]}
          onPress={doSave}
          disabled={!canSave}
        >
          <Text style={styles.saveBtnText}>{saveBtnLabel}</Text>
        </TouchableOpacity>

        {/* Поля данных груза */}
        <View style={[styles.detailsSection, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.detailsTitle, { color: theme.text }]}>Данные груза</Text>

          {savedWeight !== null && (
            <View style={[styles.lastSavedInline, { backgroundColor: theme.surfaceLight, borderColor: theme.border }]}>
              <Text style={[styles.lastSavedInlineText, { color: theme.textSecondary }]}>
                Последнее сохранение: {savedWeight} кг
              </Text>
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Название груза</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border }]}
              value={cargoName}
              onChangeText={app.setCargoName}
              placeholder="Цемент М500"
              placeholderTextColor={theme.textTertiary}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Отправитель</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border }]}
              value={sender}
              onChangeText={app.setSender}
              placeholder="Иванов"
              placeholderTextColor={theme.textTertiary}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Получатель</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border }]}
              value={receiver}
              onChangeText={app.setReceiver}
              placeholder="Петров"
              placeholderTextColor={theme.textTertiary}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Примечания</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.bg, color: theme.text, borderColor: theme.border, height: 60 }]}
              value={notes}
              onChangeText={app.setNotes}
              placeholder="Дополнительная информация"
              placeholderTextColor={theme.textTertiary}
              multiline
            />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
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
    letterSpacing: -0.5,
  },
  settingsIcon: {
    fontSize: 24,
  },
  connectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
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
  },
  disconnectBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  disconnectText: {
    fontSize: 14,
    fontWeight: '600',
  },
  connectBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  connectBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  errorMessage: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  errorBanner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  clearErrorBtn: {
    padding: 4,
    minWidth: 24,
    alignItems: 'center',
  },
  clearErrorText: {
    fontSize: 16,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 14,
    fontWeight: '500',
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
    letterSpacing: -1,
    lineHeight: 72,
  },
  weightUnit: {
    fontSize: 20,
    fontWeight: '600',
    marginTop: 4,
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
    alignItems: 'center',
    borderWidth: 1,
  },
  modeBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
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
});
