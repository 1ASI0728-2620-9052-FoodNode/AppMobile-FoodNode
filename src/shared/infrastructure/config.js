import { DEMO_MODE } from '../demo/demoMode.js';

const RAW_API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  'https://foodly-21206.chilecentral.cloudapp.azure.com';

export const API_BASE_URL = RAW_API_URL.replace(/\/+$/, '');
export const MESSAGING_WS_URL = `${API_BASE_URL.replace(/^http(s?):\/\//, 'ws$1://')}/messaging/ws`;
export { DEMO_MODE };

export { ENABLE_ROUTES } from '../featureFlags.js';

export const MOCK_FLAGS = {
  auth: DEMO_MODE || process.env.EXPO_PUBLIC_MOCK_AUTH === 'true',
  radar: DEMO_MODE || process.env.EXPO_PUBLIC_MOCK_RADAR !== 'false',
  business: DEMO_MODE || process.env.EXPO_PUBLIC_MOCK_BUSINESS !== 'false',
  community: DEMO_MODE || process.env.EXPO_PUBLIC_MOCK_COMMUNITY !== 'false',
  reservation: DEMO_MODE || process.env.EXPO_PUBLIC_MOCK_RESERVATION !== 'false',
  messaging: DEMO_MODE || process.env.EXPO_PUBLIC_MOCK_MESSAGING !== 'false',
};
