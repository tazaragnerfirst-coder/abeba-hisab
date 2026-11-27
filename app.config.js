const config = require('./config.json');
// Automatic updates switch on once easProjectId is filled in config.json.
module.exports = ({ config: base }) => ({
  ...base,
  runtimeVersion: { policy: 'appVersion' },
  updates: config.easProjectId
    ? { url: `https://u.expo.dev/${config.easProjectId}`, checkAutomatically: 'ON_LOAD', fallbackToCacheTimeout: 0, requestHeaders: { 'expo-channel-name': 'production' } }
    : { enabled: false },
  extra: config.easProjectId ? { eas: { projectId: config.easProjectId } } : {},
});
