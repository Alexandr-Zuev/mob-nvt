// Простой скрипт для создания placeholder favicon
const fs = require('fs');
const path = require('path');

// Минимальный PNG файл (1x1 пиксель, синий)
const minimalPng = Buffer.from([
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, // PNG signature
  0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52, // IHDR chunk
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, // 1x1 dimensions
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, // 8-bit RGB
  0xDE, 0x00, 0x00, 0x00, 0x0C, 0x49, 0x44, 0x41, // IDAT chunk
  0x54, 0x08, 0xD7, 0x63, 0xF8, 0xFF, 0xFF, 0x3F, // Compressed data
  0x00, 0x05, 0xFE, 0x02, 0xFE, 0xDC, 0xCC, 0x59,
  0xE7, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, // IEND chunk
  0x44, 0xAE, 0x42, 0x60, 0x82
]);

const assetsDir = path.join(__dirname, 'assets');

// Создаем директорию если не существует
if (!fs.existsSync(assetsDir)) {
  fs.mkdirSync(assetsDir, { recursive: true });
}

// Создаем favicon.png
fs.writeFileSync(path.join(assetsDir, 'favicon.png'), minimalPng);
console.log('✓ favicon.png создан');

// Создаем icon.png (тот же файл)
fs.writeFileSync(path.join(assetsDir, 'icon.png'), minimalPng);
console.log('✓ icon.png создан');

// Создаем splash.png
fs.writeFileSync(path.join(assetsDir, 'splash.png'), minimalPng);
console.log('✓ splash.png создан');

// Создаем adaptive-icon.png
fs.writeFileSync(path.join(assetsDir, 'adaptive-icon.png'), minimalPng);
console.log('✓ adaptive-icon.png создан');

console.log('\nВсе placeholder файлы созданы в assets/');
