const { withEntitlementsPlist } = require('expo/config-plugins');

const FREE_BUILD = process.env.MOMENTUM_FREE_BUILD === '1';
const PAID_ONLY_PLUGINS = ['react-native-device-activity', 'expo-widgets'];
const PAID_ONLY_ENTITLEMENTS = ['aps-environment', 'com.apple.developer.usernotifications.time-sensitive', 'com.apple.security.application-groups', 'com.apple.developer.family-controls'];

function withoutPaidEntitlements(config) {
  return withEntitlementsPlist(config, (c) => {
    for (const key of PAID_ONLY_ENTITLEMENTS) delete c.modResults[key];
    return c;
  });
}

module.exports = ({ config }) => {
  if (!FREE_BUILD) return config;
  const plugins = (config.plugins ?? []).filter((p) => !PAID_ONLY_PLUGINS.includes(Array.isArray(p) ? p[0] : p));
  return {
    ...config,
    plugins: [withoutPaidEntitlements, ...plugins],
    ios: { ...config.ios, infoPlist: { ...config.ios.infoPlist, NSSupportsLiveActivities: false } },
  };
};
