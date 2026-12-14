const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);
// On the web the database is SQLite running inside the page (src/web-sqlite.ts), not the native module.
const upstream = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  if (platform === 'web' && name === 'expo-sqlite') return { type: 'sourceFile', filePath: path.join(__dirname, 'src/web-sqlite.ts') };
  return (upstream ?? context.resolveRequest)(context, name, platform);
};
module.exports = config;
