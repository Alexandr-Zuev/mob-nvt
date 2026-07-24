# 🚀 Быстрый старт

## Установка и запуск

### 1. Установка зависимостей (если еще не установлено)
```bash
npm install --legacy-peer-deps
```

**Важно:** Флаг `--legacy-peer-deps` необходим из-за конфликтов peer dependencies в Expo SDK 52.

### 2. Запуск приложения в режиме разработки
```bash
npx expo start --clear
```

После запуска вы увидите QR-код. Далее:
- **Android**: Отсканируйте QR-код через приложение Expo Go или нажмите `a`
- **iOS**: Отсканируйте QR-код через камеру/Expo Go или нажмите `i` (macOS)
- **Web**: Нажмите `w` для открытия в браузере
- **Эмулятор**: Нажмите `a` для Android или `i` для iOS

### 3. Сборка для продакшена

**Android APK:**
```bash
npx expo build:android
```

**iOS IPA:**
```bash
npx expo build:ios
```

## 📱 Тестирование

Приложение можно протестировать:
1. На реальном устройстве через Expo Go
2. В эмуляторе Android Studio
3. В симуляторе Xcode (macOS)
4. В веб-браузере (самый быстрый способ)

## 🔧 Troubleshooting

### Ошибка "Module not found"
```bash
rm -rf node_modules
npm install --legacy-peer-deps
```

### Ошибка с Reanimated
Убедитесь, что установлены:
- `react-native-reanimated@4.5.2`
- `react-native-worklets-core@1.6.3`
- `@expo/metro-runtime@4.0.1`

Проверка:
```bash
npm list react-native-reanimated react-native-worklets-core @expo/metro-runtime
```

### Ошибка web версии
Если видите предупреждение о `@expo/metro-runtime`:
```bash
npm install @expo/metro-runtime --legacy-peer-deps
```

### Медленная работа Metro bundler
```bash
npx expo start --clear
```

## ✅ Проверка готовности

Перед запуском убедитесь:
- [ ] Все зависимости установлены
- [ ] Файлы ассетов созданы в `assets/`
- [ ] Нет ошибок TypeScript
- [ ] Metro bundler запускается без ошибок

Команда проверки:
```bash
npm list --depth=0
ls assets/
npx tsc --noEmit
```

## 📚 Дополнительная информация

Полная документация доступна в:
- [README.md](./README.md) - общая документация
- [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) - решение проблем
- [DEPENDENCIES.md](./DEPENDENCIES.md) - список зависимостей
- [CHECKLIST.md](./CHECKLIST.md) - чеклист запуска
