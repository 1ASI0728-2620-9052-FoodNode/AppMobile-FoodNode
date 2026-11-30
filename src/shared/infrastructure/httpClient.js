
import axios from 'axios';
import { API_BASE_URL } from './config.js';
import { secureStorage } from './secureStorage.js';

export const httpClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let _onUnauthorized = null;

export function setUnauthorizedHandler(fn) {
  _onUnauthorized = fn;
}

// Agrega el JWT a las peticiones autenticadas
httpClient.interceptors.request.use(async (config) => {
  const token = await secureStorage.getToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Maneja las respuestas y los errores de autenticacion
httpClient.interceptors.response.use(
  (response) => response,

  async (error) => {
    const hadAuthHeader = Boolean(error.config?.headers?.Authorization);
    if (error.response?.status === 401 && hadAuthHeader) {
      await secureStorage.deleteToken();

      if (_onUnauthorized) {
        _onUnauthorized();
      }
    }

    return Promise.reject(error);
  }
);

