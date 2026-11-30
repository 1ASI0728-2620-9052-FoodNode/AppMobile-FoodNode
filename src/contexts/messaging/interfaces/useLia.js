import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { useDependencies } from '../../../app/providers/DependencyProvider.jsx';
import { useDemoData } from '../../../app/providers/DemoDataProvider.jsx';
import { LiaChatSession } from '../application/LiaChatSession.js';

const LOCATION_TIMEOUT_MS = 3000;

function toPlainCoordinates(coords) {
  if (!coords) return null;
  const { latitude, longitude } = coords;
  return typeof latitude === 'number' && typeof longitude === 'number'
    ? { latitude, longitude }
    : null;
}

export function useLia({ conversationId: initialConversationId = null, isNew = false } = {}) {
  const container = useDependencies();
  const { locationProvider, searchHandler } = container.radar;
  const { placesById, rememberPlaces } = useDemoData();

  const [sessionEpoch, setSessionEpoch] = useState(0);
  const session = useMemo(
    () => new LiaChatSession(container.messaging),
    [container, sessionEpoch, initialConversationId, isNew],
  );

  const [messages, setMessages] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [conversation, setConversation] = useState(null);
  const [error, setError] = useState(null);
  const [hasLocation, setHasLocation] = useState(false);
  const [nearbyPlaces, setNearbyPlaces] = useState(() => [...placesById.values()]);
  const coordsRef = useRef(null);
  const mountedRef = useRef(true);

  const resolveCoordinates = useCallback(async () => {
    if (coordsRef.current) return coordsRef.current;
    try {
      const granted = await locationProvider.requestPermission();
      if (!granted) return null;
      coordsRef.current = toPlainCoordinates(await locationProvider.getCurrentCoordinates());
      if (coordsRef.current && mountedRef.current) {
        setHasLocation(true);
      }
    } catch (_e) {
      // Sin ubicación el chat funciona igual, solo sin recomendaciones por cercanía.
    }
    return coordsRef.current;
  }, [locationProvider]);

  const loadNearbyPlaces = useCallback(async (coords) => {
    if (!searchHandler || !coords) return;
    try {
      const res = await searchHandler.execute(coords.latitude, coords.longitude, 3);
      if (mountedRef.current && res?.items?.length) {
        rememberPlaces(res.items);
        setNearbyPlaces(res.items);
      }
    } catch (_e) {
      // Fallback a los ya cacheados en placesById
    }
  }, [searchHandler, rememberPlaces]);

  useEffect(() => {
    if (placesById.size > 0 && nearbyPlaces.length === 0) {
      setNearbyPlaces([...placesById.values()]);
    }
  }, [placesById, nearbyPlaces.length]);

  useEffect(() => {
    mountedRef.current = true;
    const startBlank = sessionEpoch > 0 || (isNew && !initialConversationId);

    if (startBlank) {
      setConversation(null);
      setMessages([]);
      setIsLoading(false);
      resolveCoordinates().then((coords) => {
        if (coords) loadNearbyPlaces(coords);
      });
      return () => {
        mountedRef.current = false;
        session.cancel();
      };
    }

    setIsLoading(true);
    (async () => {
      try {
        if (initialConversationId) {
          session.conversationId = initialConversationId;
          const msgs = await container.messaging.getMessagesHandler.execute({
            conversationId: initialConversationId,
          });
          if (!mountedRef.current) return;
          session._setServerMessages(msgs);
          setConversation({ id: initialConversationId, status: 'ACTIVE' });
          setMessages(session.messages);
        } else {
          const loaded = await session.load();
          if (!mountedRef.current) return;
          setConversation(loaded.conversation);
          setMessages(loaded.messages);
        }
      } catch (_e) {
        if (mountedRef.current) setError('No se pudo cargar tu conversación con Lía.');
      } finally {
        if (mountedRef.current) setIsLoading(false);
      }
    })();

    resolveCoordinates().then((coords) => {
      if (coords) loadNearbyPlaces(coords);
    });

    return () => {
      mountedRef.current = false;
      session.cancel();
    };
  }, [session, sessionEpoch, initialConversationId, isNew, container.messaging, resolveCoordinates, loadNearbyPlaces]);

  const sendMessage = useCallback(async (content, coordinates = null) => {
    if (!content || !content.trim() || isTyping) return;

    setError(null);
    setIsTyping(true);
    try {
      const coords = toPlainCoordinates(coordinates)
        ?? coordsRef.current
        ?? await Promise.race([
          resolveCoordinates(),
          new Promise((resolve) => setTimeout(() => resolve(null), LOCATION_TIMEOUT_MS)),
        ]);

      if (coords && nearbyPlaces.length === 0) {
        loadNearbyPlaces(coords);
      }

      await session.send(content, coords, (next) => {
        if (mountedRef.current) setMessages(next);
      });
      if (mountedRef.current && session.conversationId) {
        setConversation((prev) => prev ?? { id: session.conversationId, status: 'ACTIVE', messages: [] });
      }
    } catch (_e) {
      if (mountedRef.current) setError('No se pudo enviar tu mensaje. Intenta de nuevo.');
    } finally {
      if (mountedRef.current) setIsTyping(false);
    }
  }, [session, isTyping, resolveCoordinates, nearbyPlaces.length, loadNearbyPlaces]);

  const startReservationChat = useCallback((huariqueName) => {
    sendMessage(`Quiero reservar una mesa en ${huariqueName}`);
  }, [sendMessage]);

  const startNewConversation = useCallback(() => {
    session.cancel();
    setError(null);
    setIsTyping(false);
    setSessionEpoch((n) => n + 1);
  }, [session]);

  const refreshMessages = useCallback(async () => {
    try {
      const loaded = await session.load();
      if (mountedRef.current && loaded.conversation) setMessages(loaded.messages);
    } catch (_e) {
      // Se mantiene lo que ya se muestra.
    }
  }, [session]);

  return {
    messages,
    sendMessage,
    isTyping,
    isLoading,
    error,
    conversation,
    hasLocation,
    nearbyPlaces,
    startReservationChat,
    startNewConversation,
    refreshMessages,
  };
}
