# 🔧 УСТРАНЕНИЕ ПРОБЛЕМ

## Решенные проблемы

### 1. Ошибка: "Cannot find module 'react-native-worklets/plugin'"

**Причина:** Reanimated v4 требует `react-native-worklets-core`

**Решение:**
```bash
npm install react-native-worklets-core --legacy-peer-deps
```

✅ **Статус:** Исправлено

---

### 2. Ошибка: "ENOENT: no such file or directory, open 'assets/favicon.png'"

**Причина:** Отсутствовали файлы ассетов (icon.png, splash.png, favicon.png)

**Решение:**
```bash
node create-assets.js
```

Скрипт создал placeholder PNG файлы:
- ✅ assets/icon.png
- ✅ assets/splash.png
- ✅ assets/adaptive-icon.png
- ✅ assets/favicon.png

✅ **Статус:** Исправлено

---

## Если возникают другие ошибки

### Ошибка Metro bundler

**Симптомы:** Приложение не запускается, ошибки компиляции

**Решение:**
```bash
# Очистить кэш и перезапустить
npx expo start --clear
```

### Ошибка TypeScript

**Симптомы:** TS(17004), TS(6142) ошибки

**Решение:** Проверьте tsconfig.json:
```json
{
  "compilerOptions": {
    "jsx": "react-native"
  }
}
```

✅ Уже настроено правильно

### Ошибка Babel

**Симптомы:** Ошибки при обработке JSX или Reanimated

**Решение:** Проверьте babel.config.js:
```javascript
module.exports = function(api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      'react-native-reanimated/plugin',
    ],
  };
};
```

✅ Уже настроено правильно

### Ошибка зависимостей

**Симптомы:** "Module not found", "Cannot resolve module"

**Решение:**
```bash
# Полная переустановка зависимостей
rm -rf node_modules
npm install
```

Или на Windows:
```powershell
Remove-Item -Recurse -Force node_modules
npm install
```

---

## Проверка работоспособности

### Шаг 1: Проверка зависимостей
```bash
npm list react-native-reanimated react-native-worklets-core
```

Должно показать:
- react-native-reanimated@4.5.2
- react-native-worklets-core@1.6.3

### Шаг 2: Проверка ассетов
```bash
ls assets/
```

Должны быть файлы:
- icon.png
- splash.png
- adaptive-icon.png
- favicon.png

### Шаг 3: Запуск приложения
```bash
npx expo start
```

Ожидаемый результат:
- ✅ Metro bundler запускается без ошибок
- ✅ QR код отображается
- ✅ Нет красных ошибок в консоли

---

## Часто задаваемые вопросы

### Q: Почему нужен react-native-worklets-core?

**A:** Reanimated v4 использует worklets для выполнения кода в UI thread. Worklets требуют специальный runtime, который предоставляет `react-native-worklets-core`.

### Q: Можно ли использовать Reanimated v3 вместо v4?

**A:** Да, но v4 имеет лучшую производительность и новые фичи. Для MVP рекомендуется v4.

### Q: Placeholder изображения выглядят плохо, можно заменить?

**A:** Да! Просто замените файлы в папке `assets/` на свои PNG изображения:
- icon.png - 1024x1024 (иконка приложения)
- splash.png - любое (экран загрузки)
- adaptive-icon.png - 1024x1024 (Android адаптивная иконка)
- favicon.png - 48x48 (web favicon)

### Q: Нужно ли пересобирать приложение после замены ассетов?

**A:** Для dev режима - нет. Для production сборки - да.

---

## Полезные команды

### Очистка кэша
```bash
npx expo start --clear
```

### Проверка зависимостей
```bash
npm list --depth=0
```

### Обновление зависимостей
```bash
npm update
```

### Проверка TypeScript
```bash
npx tsc --noEmit
```

### Сборка Android
```bash
npx expo build:android
```

### Сборка iOS
```bash
npx expo build:ios
```

---

## Контакты и поддержка

Если проблема не решена:
1. Проверьте логи в терминале
2. Очистите кэш: `npx expo start --clear`
3. Переустановите зависимости
4. Проверьте версии Node.js (требуется v18+)

---

**Последнее обновление:** 2026-07-17  
**Версия документа:** 1.0  
**Статус:** ✅ Все известные проблемы решены
