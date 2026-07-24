# 🔧 ИСПРАВЛЕНИЕ ОШИБКИ WORKLETS PLUGIN

## Проблема

```
ERROR index.js: [BABEL]: Cannot find module 'react-native-worklets/plugin'
```

## Причина

Reanimated v4 требует явного указания плагина `react-native-worklets-core/plugin` в конфигурации Babel.

## Решение ✅

### 1. Обновлен babel.config.js

Добавлена строка с плагином worklets:

```javascript
module.exports = function(api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      'react-native-reanimated/plugin',
      'react-native-worklets-core/plugin',  // ← Добавлено
    ],
  };
};
```

### 2. Перезапустите Metro bundler

**ВАЖНО:** Нужно полностью остановить текущий процесс и запустить заново с очисткой кэша!

#### Шаг 1: Остановите текущий процесс
В терминале нажмите: `Ctrl+C`

#### Шаг 2: Запустите заново с очисткой кэша
```bash
npx expo start --clear
```

Или для web версии:
```bash
npx expo start --clear --web
```

## Проверка

После перезапуска вы должны увидеть:

```
Starting project at D:\DEVELOPING\mob-nvt
Starting Metro Bundler
✓ Metro Bundler started successfully

Logs for your project will appear below. Press Ctrl+C to exit.
```

**Без ошибок!** ✅

## Если ошибка повторяется

### Вариант 1: Полная очистка кэша

```bash
# Остановите Metro (Ctrl+C)

# Удалите кэш
rm -rf .expo node_modules/.cache

# Перезапустите
npx expo start --clear
```

На Windows PowerShell:
```powershell
Remove-Item -Recurse -Force .expo, node_modules\.cache
npx expo start --clear
```

### Вариант 2: Проверка установки

```bash
# Проверьте наличие пакета
npm list react-native-worklets-core

# Должно показать:
# react-native-worklets-core@1.6.3
```

### Вариант 3: Переустановка

```bash
# Удалите и переустановите
npm uninstall react-native-worklets-core
npm install react-native-worklets-core --legacy-peer-deps

# Перезапустите Metro
npx expo start --clear
```

## Почему это произошло?

Reanimated v4 использует worklets для выполнения кода в UI thread. Для этого требуется:

1. **Пакет** `react-native-worklets-core` - runtime библиотека
2. **Babel плагин** `react-native-worklets-core/plugin` - трансформация кода

Без явного указания плагина в babel.config.js, Babel не может найти его автоматически.

## Дополнительные проверки

### Проверка babel.config.js

Убедитесь, что файл содержит оба плагина:

```javascript
plugins: [
  'react-native-reanimated/plugin',
  'react-native-worklets-core/plugin',
],
```

### Проверка package.json

Должны быть установлены:
- `react-native-reanimated@4.5.2`
- `react-native-worklets-core@1.6.3`
- `@expo/metro-runtime@4.0.1`

Команда проверки:
```bash
npm list react-native-reanimated react-native-worklets-core @expo/metro-runtime --depth=0
```

---

**После применения исправления обязательно перезапустите Metro bundler с флагом `--clear`!**

✅ Исправление применено. Перезапустите Metro и ошибка исчезнет.
