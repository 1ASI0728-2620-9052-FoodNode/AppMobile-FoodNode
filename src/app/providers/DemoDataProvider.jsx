import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { DEMO_MODE } from '../../shared/demo/demoMode.js';
import { MOCK_FLAGS } from '../../shared/infrastructure/config.js';
import { reservationRepository } from '../../contexts/reservation/infrastructure/HttpReservationRepository.js';

const DemoDataContext = createContext(null);
const RESERVATIONS_KEY = 'foodly_reservations_v1';

function normalizeReservation(r) {
  if (!r) return r;
  return {
    ...r,
    status: String(r.status || 'pending').toLowerCase(),
    party: r.partySize ?? r.party ?? 2,
    partySize: r.partySize ?? r.party ?? 2,
  };
}

async function loadStoredReservations() {
  try {
    let raw = null;
    if (Platform.OS === 'web') {
      raw = globalThis.localStorage?.getItem(RESERVATIONS_KEY) ?? null;
    } else {
      const SecureStore = await import('expo-secure-store');
      raw = await SecureStore.getItemAsync(RESERVATIONS_KEY);
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeReservation) : [];
  } catch {
    return [];
  }
}

async function saveStoredReservations(list) {
  try {
    const raw = JSON.stringify(list);
    if (Platform.OS === 'web') {
      globalThis.localStorage?.setItem(RESERVATIONS_KEY, raw);
      return;
    }
    const SecureStore = await import('expo-secure-store');
    await SecureStore.setItemAsync(RESERVATIONS_KEY, raw);
  } catch {
    // ignore storage errors
  }
}

export function DemoDataProvider({ children }) {
  const [favorites, setFavorites] = useState(() => (DEMO_MODE ? new Set(['h1', 'h2']) : new Set()));
  const [placesById, setPlacesById] = useState(() => new Map());
  const [reservations, setReservations] = useState([]);
  const [activeRoute, setActiveRoute] = useState(null);

  const useMockReservation = MOCK_FLAGS.reservation;

  useEffect(() => {
    if (useMockReservation) {
      loadStoredReservations().then((stored) => {
        if (stored.length > 0) setReservations(stored);
      });
    }
  }, [useMockReservation]);

  const rememberPlaces = useCallback((places) => {
    if (!Array.isArray(places) || places.length === 0) return;
    setPlacesById((current) => {
      let changed = false;
      for (const place of places) {
        if (place?.id && current.get(place.id) !== place) {
          changed = true;
          break;
        }
      }
      if (!changed) return current;
      const next = new Map(current);
      for (const place of places) {
        if (place?.id) next.set(place.id, place);
      }
      return next;
    });
  }, []);

  const toggleFavorite = useCallback((id) => {
    setFavorites((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const refreshMyReservations = useCallback(async () => {
    if (useMockReservation) return reservations;
    const list = await reservationRepository.listMine();
    const normalized = list.map(normalizeReservation);
    setReservations(normalized);
    return normalized;
  }, [useMockReservation, reservations]);

  const refreshHuariqueReservations = useCallback(async (huariqueId) => {
    if (useMockReservation || !huariqueId) return reservations;
    const list = await reservationRepository.listByHuarique(huariqueId);
    const normalized = list.map(normalizeReservation);
    setReservations(normalized);
    return normalized;
  }, [useMockReservation, reservations]);

  const addReservation = useCallback(async (reservation) => {
    if (!useMockReservation && reservation.huariqueId) {
      const created = await reservationRepository.create({
        huariqueId: reservation.huariqueId,
        huariqueName: reservation.huariqueName,
        dinerName: reservation.dinerName,
        date: reservation.date,
        time: reservation.time,
        partySize: reservation.partySize ?? reservation.party ?? 2,
        notes: reservation.notes,
      });
      const normalized = normalizeReservation({
        ...created,
        location: reservation.location ?? null,
      });
      setReservations((current) => [normalized, ...current.filter((r) => r.id !== normalized.id)]);
      return normalized;
    }

    const saved = normalizeReservation({
      ...reservation,
      id: `res-${Date.now()}`,
      code: `FD-${Math.floor(100000 + Math.random() * 900000)}`,
      status: reservation.status || 'pending',
      createdAt: new Date().toISOString(),
    });
    setReservations((current) => {
      const next = [saved, ...current];
      saveStoredReservations(next);
      return next;
    });
    return saved;
  }, [useMockReservation]);

  const updateReservationStatus = useCallback(async (id, status) => {
    if (!useMockReservation) {
      const updated = await reservationRepository.updateStatus(id, String(status).toUpperCase());
      const normalized = normalizeReservation(updated);
      setReservations((current) => current.map((r) => (r.id === id ? { ...r, ...normalized } : r)));
      return normalized;
    }

    setReservations((current) => {
      const next = current.map((r) => (r.id === id ? { ...r, status } : r));
      saveStoredReservations(next);
      return next;
    });
    return null;
  }, [useMockReservation]);

  const startRoute = useCallback((route) => {
    setActiveRoute({ ...route, currentStopIndex: 0 });
  }, []);

  const advanceRoute = useCallback(() => {
    setActiveRoute((current) => {
      if (!current) return null;
      if (current.currentStopIndex >= current.stops.length - 1) return null;
      return { ...current, currentStopIndex: current.currentStopIndex + 1 };
    });
  }, []);

  const value = useMemo(
    () => ({
      favorites,
      placesById,
      rememberPlaces,
      isFavorite: (id) => favorites.has(id),
      toggleFavorite,
      reservations,
      addReservation,
      updateReservationStatus,
      refreshMyReservations,
      refreshHuariqueReservations,
      activeRoute,
      startRoute,
      advanceRoute,
    }),
    [
      favorites,
      placesById,
      rememberPlaces,
      toggleFavorite,
      reservations,
      addReservation,
      updateReservationStatus,
      refreshMyReservations,
      refreshHuariqueReservations,
      activeRoute,
      startRoute,
      advanceRoute,
    ],
  );

  return <DemoDataContext.Provider value={value}>{children}</DemoDataContext.Provider>;
}

export function useDemoData() {
  const context = useContext(DemoDataContext);
  if (!context) throw new Error('useDemoData must be used within DemoDataProvider');
  return context;
}
