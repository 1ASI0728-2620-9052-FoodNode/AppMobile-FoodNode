import { Platform } from 'react-native';
import { ISessionStorage } from '../domain/ISessionStorage.js';
import { secureStorage } from '../../../shared/infrastructure/secureStorage.js';

const SESSION_KEY = 'foodly_session';

export class SecureStoreSessionStorage extends ISessionStorage {
  async saveSession(session) {
    await secureStorage.saveToken(session.token);

    const payload = JSON.stringify({
      token: session.token,
      expiresAt: session.expiresAt,
      user: session.user,
    });

    if (Platform.OS === 'web') {
      globalThis.localStorage?.setItem(SESSION_KEY, payload);
      return;
    }

    const SecureStore = await import('expo-secure-store');
    await SecureStore.setItemAsync(SESSION_KEY, payload);
  }

  async getSession() {
    let raw = null;
    if (Platform.OS === 'web') {
      raw = globalThis.localStorage?.getItem(SESSION_KEY) ?? null;
    } else {
      const SecureStore = await import('expo-secure-store');
      raw = await SecureStore.getItemAsync(SESSION_KEY);
    }

    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  async clearSession() {
    await secureStorage.deleteToken();
    if (Platform.OS === 'web') {
      globalThis.localStorage?.removeItem(SESSION_KEY);
      return;
    }
    const SecureStore = await import('expo-secure-store');
    await SecureStore.deleteItemAsync(SESSION_KEY);
  }
}
