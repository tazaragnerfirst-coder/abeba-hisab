const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// the web version of expo-sqlite loads its database engine from a .wasm file
config.resolver.assetExts.push('wasm');
module.exports = config;
