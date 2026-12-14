const config = require('./config.json');
// Two apps from one code base: the worker app (default) and the owner app (APP_VARIANT=owner).
// Automatic updates switch on once easProjectId is filled in config.json. The owner app uses its own channel and runtime version.
const owner = process.env.APP_VARIANT === 'owner';
module.exports = ({ config: base }) => ({
  ...base,
  name: owner ? 'Abeba Owner' : base.name,
  android: { ...base.android, package: owner ? 'com.bytaza.abebaowner' : base.android.package },
  runtimeVersion: owner ? 'owner-1' : { policy: 'appVersion' },
  updates: config.easProjectId
    ? { url: `https://u.expo.dev/${config.easProjectId}`, checkAutomatically: 'ON_LOAD', fallbackToCacheTimeout: 0, requestHeaders: { 'expo-channel-name': owner ? 'owner' : 'production' } }
    : { enabled: false },
  web: { bundler: 'metro', output: 'single', name: owner ? 'Abeba Owner' : 'Abeba Hisab', shortName: owner ? 'Abeba Owner' : 'Abeba', themeColor: '#F39230', backgroundColor: '#F1F1F3' },
  // the web page lives at a sub-path on GitHub Pages
  experiments: { ...base.experiments, ...(process.env.WEB_BASE ? { baseUrl: process.env.WEB_BASE } : {}) },
  extra: { variant: owner ? 'owner' : 'worker', ...(config.easProjectId ? { eas: { projectId: config.easProjectId } } : {}) },
});
