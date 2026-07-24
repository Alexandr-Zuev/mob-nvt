# 📦 УСТАНОВЛЕННЫЕ ЗАВИСИМОСТИ

## Основные зависимости

### Критические для работы приложения:
- ✅ `react-native-reanimated@4.5.2` - анимации
- ✅ `react-native-worklets-core@1.6.3` - runtime для worklets
- ✅ `@expo/metro-runtime@4.0.1` - поддержка web версии
- ✅ `@tanstack/react-query@5.101.2` - управление данными
- ✅ `@react-navigation/*` - навигация

### Полный список:
```json
{
  "@expo/vector-icons": "^15.1.1",
  "@expo/metro-runtime": "^4.0.1",
  "@react-native-async-storage/async-storage": "^3.1.1",
  "@react-navigation/bottom-tabs": "^7.18.10",
  "@react-navigation/native": "^7.3.10",
  "@react-navigation/native-stack": "^7.18.2",
  "@tanstack/react-query": "^5.101.2",
  "expo": "~52.0.0",
  "expo-status-bar": "^57.0.1",
  "react": "18.3.1",
  "react-dom": "18.3.1",
  "react-native": "0.76.3",
  "react-native-gesture-handler": "^3.0.2",
  "react-native-reanimated": "^4.5.2",
  "react-native-safe-area-context": "^5.8.0",
  "react-native-screens": "^4.26.2",
  "react-native-web": "~0.19.13",
  "react-native-worklets-core": "^1.6.3"
}
```

## Dev зависимости:
```json
{
  "@babel/core": "^7.25.2",
  "@types/react": "~18.3.12",
  "typescript": "^5.3.3"
}
```

## Важные замечания:

### 1. react-native-worklets-core
**Обязателен для Reanimated v4!**

Без этого пакета возникнет ошибка:
```
Cannot find module 'react-native-worklets/plugin'
```

Установка:
```bash
npm install react-native-worklets-core --legacy-peer-deps
```

### 2. @expo/metro-runtime
**Необходим для web версии!**

Без этого пакета web версия не будет работать корректно.

Установка:
```bash
npm install @expo/metro-runtime --legacy-peer-deps
```

### 3. Конфликты зависимостей
При установке может возникнуть конфликт peer dependencies. Это нормально для Expo SDK 52.

Решение - использовать флаг:
```bash
npm install <package> --legacy-peer-deps
```

## Проверка установки:

```bash
# Проверить все зависимости
npm list --depth=0

# Проверить конкретные пакеты
npm list react-native-reanimated react-native-worklets-core @expo/metro-runtime
```

## Если возникают проблемы:

### Полная переустановка:
```bash
rm -rf node_modules package-lock.json
npm install --legacy-peer-deps
```

Или на Windows PowerShell:
```powershell
Remove-Item -Recurse -Force node_modules, package-lock.json
npm install --legacy-peer-deps
```

### Очистка кэша:
```bash
npx expo start --clear
```

---

**Последнее обновление:** 2026-07-17  
**Все зависимости установлены и проверены** ✅
