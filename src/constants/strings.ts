"// i18n constants - all user-facing strings extracted here
export const Strings = {
  // Navigation
  nav: {
    weighing: 'Весы',
    journal: 'Журнал',
    export: 'Экспорт',
    logs: 'Логи',
    settings: 'Настройки',
  },

  // Common
  common: {
    save: 'Сохранить',
    cancel: 'Отмена',
    delete: 'Удалить',
    edit: 'Редактировать',
    clear: 'Очистить',
    export: 'Экспорт',
    import: 'Импорт',
    confirm: 'Подтвердить',
    close: 'Закрыть',
    done: 'Готово',
    back: 'Назад',
    next: 'Далее',
    loading: 'Загрузка...',
    error: 'Ошибка',
    success: 'Успешно',
    warning: 'Внимание',
    info: 'Информация',
    yes: 'Да',
    no: 'Нет',
    ok: 'ОК',
    search: 'Поиск',
    filter: 'Фильтр',
    sort: 'Сортировка',
    all: 'Все',
    none: 'Нет',
    select: 'Выбрать',
    selected: 'Выбрано',
    apply: 'Применить',
    reset: 'Сброс',
  },

  // Weighing Screen
  weighing: {
    title: 'Весы',
    connectScales: 'Подключите весы',
    waitingForData: 'Ожидание данных...',
    waitingForStabilization: 'Ожидание стабилизации...',
    saveWeight: 'Сохранить вес',
    cannotSave: 'Нельзя сохранить',
    disconnected: 'Отключено',
    connected: 'Подключено',
    device: 'Устройство',
    weight: 'Вес',
    stable: 'Стабильно',
    unstable: 'Нестабильно',
    kg: 'кг',
    lb: 'фунт',
    mode: {
      manual: 'Ручной',
      auto: 'Авто',
      interval: 'Интервал',
    },
    cargo: {
      title: 'Данные груза',
      cargoName: 'Название груза',
      sender: 'Отправитель',
      receiver: 'Получатель',
      notes: 'Примечания',
      placeholder: {
        cargoName: 'Цемент М500',
        sender: 'Иванов',
        receiver: 'Петров',
        notes: 'Дополнительная информация',
      },
    },
    lastSaved: 'Последнее сохранение',
    errorSave: 'Не удалось сохранить вес',
  },

  // Settings Screen
  settings: {
    title: 'Настройки',
    sections: {
      general: 'Общие',
      bluetooth: 'Bluetooth',
      stability: 'Стабилизация',
      export: 'Экспорт',
      advanced: 'Дополнительно',
    },
    theme: {
      title: 'Тема',
      light: 'Светлая',
      dark: 'Тёмная',
      system: 'Системная',
    },
    units: {
      title: 'Единицы измерения',
      kg: 'Килограммы (кг)',
      lb: 'Фунты (lb)',
    },
    autoSave: {
      title: 'Автосохранение',
      interval: 'Интервал автосохранения (сек)',
      clearFields: 'Очищать поля после сохранения',
    },
    stability: {
      title: 'Настройки стабилизации',
      delta: 'Дельта стабильности (кг)',
      time: 'Время стабильности (сек)',
    },
    bluetooth: {
      title: 'Bluetooth',
      scan: 'Поиск устройств',
      connect: 'Подключить',
      disconnect: 'Отключить',
      noDevices: 'Устройства не найдены',
      scanning: 'Сканирование...',
      permissionRequired: 'Требуются разрешения Bluetooth',
    },
    export: {
      title: 'Настройки экспорта',
      signature: 'Подпись в отчёте',
      format: 'Формат по умолчанию',
    },
    advanced: {
      title: 'Дополнительно',
      resetSettings: 'Сбросить настройки',
      resetConfirm: 'Вы уверены? Все настройки будут сброшены к значениям по умолчанию.',
      clearData: 'Очистить все данные',
      clearDataConfirm: 'Это действие необратимо. Удалятся все взвешивания и логи.',
    },
  },

  // Export Screen
  export: {
    title: 'Экспорт',
    format: {
      title: 'Формат',
      excel: 'Excel (.xlsx)',
      pdf: 'PDF-акт',
      csv: 'CSV (.csv)',
    },
    period: {
      title: 'Период',
      all: 'Все записи',
      today: 'Сегодня',
      month: 'Этот месяц',
      custom: 'Произвольный',
    },
    preview: {
      title: 'Предпросмотр',
      count: 'зап.',
      empty: 'Нет записей за выбранный период',
      more: 'и ещё',
    },
    button: {
      export: 'Экспортировать',
      exporting: 'Экспорт...',
    },
    success: 'Экспортировано записей: ',
    error: 'Не удалось экспортировать',
    noData: 'Нет данных',
    noRecords: 'Нет записей для экспорта за выбранный период',
  },

  // Journal Screen
  journal: {
    title: 'Журнал взвешиваний',
    empty: 'Журнал пуст',
    noRecords: 'Нет записей',
    deleteConfirm: 'Удалить эту запись?',
    deleteAllConfirm: 'Очистить весь журнал? Это действие необратимо.',
    filters: {
      title: 'Фильтры',
      dateFrom: 'От даты',
      dateTo: 'До даты',
      cargo: 'Груз',
      sender: 'Отправитель',
      receiver: 'Получатель',
      protocol: 'Протокол',
      device: 'Устройство',
    },
    record: {
      weight: 'Вес',
      mode: 'Режим',
      cargo: 'Груз',
      sender: 'Отправитель',
      receiver: 'Получатель',
      notes: 'Примечания',
      protocol: 'Протокол',
      device: 'Устройство',
      status: 'Статус',
      date: 'Дата',
      time: 'Время',
    },
    stats: {
      totalRecords: 'Всего записей',
      totalWeight: 'Общий вес',
      avgWeight: 'Средний вес',
    },
  },

  // Logs Screen
  logs: {
    title: 'Логи системы',
    empty: 'Логи пусты',
    clear: 'Очистить логи',
    clearConfirm: 'Очистить все логи?',
    export: 'Экспорт логов',
    filter: {
      level: 'Уровень',
      type: 'Тип',
      all: 'Все',
      debug: 'Отладка',
      info: 'Информация',
      warn: 'Предупреждение',
      error: 'Ошибка',
    },
    level: {
      debug: 'DEBUG',
      info: 'INFO',
      warn: 'WARN',
      error: 'ERROR',
    },
    type: {
      system: 'Система',
      connection: 'Соединение',
      save: 'Сохранение',
      parse: 'Парсинг',
      export: 'Экспорт',
    },
  },

  // BLE Device List
  ble: {
    title: 'Bluetooth устройства',
    scan: 'Поиск',
    scanning: 'Сканирование...',
    stopScan: 'Остановить',
    noDevices: 'Устройств не найдено',
    connect: 'Подключить',
    disconnect: 'Отключить',
    connected: 'Подключено',
    saved: 'Сохранено',
    save: 'Сохранить',
    forget: 'Забыть',
    rssi: 'Сигнал',
    unknown: 'Неизвестное устройство',
    permissionError: 'Нет разрешений Bluetooth. Разрешите доступ в настройках.',
    connectError: 'Не удалось подключиться',
    disconnectError: 'Ошибка отключения',
  },

  // Errors
  errors: {
    generic: 'Произошла ошибка',
    network: 'Ошибка сети',
    storage: 'Ошибка хранилища',
    permission: 'Нет разрешения',
    bluetooth: 'Ошибка Bluetooth',
    parse: 'Ошибка парсинга данных',
    export: 'Ошибка экспорта',
    import: 'Ошибка импорта',
    notFound: 'Не найдено',
    timeout: 'Таймаут',
    unknown: 'Неизвестная ошибка',
  },

  // Success messages
  success: {
    saved: 'Сохранено',
    deleted: 'Удалено',
    cleared: 'Очищено',
    exported: 'Экспортировано',
    imported: 'Импортировано',
    connected: 'Подключено',
    disconnected: 'Отключено',
    settingsSaved: 'Настройки сохранены',
    settingsReset: 'Настройки сброшены',
  },

  // Units
  units: {
    kg: 'кг',
    lb: 'фунт',
    g: 'г',
  },

  // Date/Time formats
  dateTime: {
    dateFormat: 'DD.MM.YYYY',
    timeFormat: 'HH:mm',
    dateTimeFormat: 'DD.MM.YYYY HH:mm',
  },
} as const;

// Type for translation keys
export type TranslationKey = keyof typeof Strings;

// Helper to get nested strings
export function t(key: string): string {
  const parts = key.split('.');
  let current: any = Strings;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = current[part];
    } else {
      return key; // fallback to key if not found
    }
  }
  return typeof current === 'string' ? current : key;
}"