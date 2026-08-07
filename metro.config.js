const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.platforms = ['android', 'ios', 'web', 'native'];

// Add buffer polyfill
config.resolver.alias = {
  ...config.resolver.alias,
  buffer: 'buffer',
};

module.exports = config;