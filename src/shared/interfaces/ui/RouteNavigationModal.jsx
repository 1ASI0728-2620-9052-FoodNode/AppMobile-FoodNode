import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { colors } from '../theme/colors.js';
import { spacing } from '../theme/spacing.js';
import { typography } from '../theme/typography.js';

function formatDistanceLabel(meters) {
  if (!Number.isFinite(meters)) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatDurationLabel(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs} h ${rem} min`;
}

function buildStepInstruction(step) {
  if (!step) return 'Dirígete hacia el destino';
  const type = step.maneuver?.type || '';
  const mod = step.maneuver?.modifier || '';
  const road = step.name ? ` por ${step.name}` : '';
  if (type === 'arrive') return '¡Has llegado a tu destino!';
  if (type === 'depart') return `Inicia el recorrido${road}`;
  if (mod.includes('left')) return `Gira a la izquierda${road}`;
  if (mod.includes('right')) return `Gira a la derecha${road}`;
  if (mod.includes('straight')) return `Continúa recto${road}`;
  return `Sigue${road}`;
}

function buildMapHtml(destLat, destLng, destName) {
  const safeName = JSON.stringify(destName || 'Destino');
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #f4efe6; }
    .user-dot { width: 16px; height: 16px; border-radius: 50%; background: #2563eb; border: 3px solid #fff; box-shadow: 0 0 8px rgba(37,99,235,0.7); }
    .dest-pin { width: 22px; height: 22px; border-radius: 50%; background: #C85A17; border: 3px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.4); }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const dest = [${destLat}, ${destLng}];
    const map = L.map('map', { zoomControl: false }).setView(dest, 16);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    const destIcon = L.divIcon({ className: '', html: '<div class="dest-pin"></div>', iconSize: [22, 22], iconAnchor: [11, 11] });
    L.marker(dest, { icon: destIcon }).addTo(map).bindPopup(${safeName});

    let userMarker = null;
    let routeLine = null;
    let fittedOnce = false;

    window.updateNavigation = function(userLat, userLng, coordsLatLng) {
      const userPos = [userLat, userLng];
      if (!userMarker) {
        const userIcon = L.divIcon({ className: '', html: '<div class="user-dot"></div>', iconSize: [16, 16], iconAnchor: [8, 8] });
        userMarker = L.marker(userPos, { icon: userIcon }).addTo(map);
      } else {
        userMarker.setLatLng(userPos);
      }

      if (routeLine) {
        map.removeLayer(routeLine);
      }
      const lineCoords = (coordsLatLng && coordsLatLng.length > 1) ? coordsLatLng : [userPos, dest];
      routeLine = L.polyline(lineCoords, { color: '#C85A17', weight: 5, opacity: 0.9 }).addTo(map);

      if (!fittedOnce) {
        fittedOnce = true;
        map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });
      }
    };
  </script>
</body>
</html>`;
}

export function RouteNavigationModal({ visible, destination, onClose }) {
  const webViewRef = useRef(null);
  const [userPos, setUserPos] = useState(null);
  const [routeInfo, setRouteInfo] = useState({
    distance: null,
    duration: null,
    instruction: 'Obteniendo tu ubicación...',
    coords: null,
  });
  const [isLoading, setIsLoading] = useState(true);

  const destLat = destination?.latitude;
  const destLng = destination?.longitude;
  const destName = destination?.name || 'Huarique';

  useEffect(() => {
    if (!visible || typeof destLat !== 'number' || typeof destLng !== 'number') return undefined;

    let subscription = null;
    let active = true;
    setIsLoading(true);

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          if (active) {
            setRouteInfo((prev) => ({
              ...prev,
              instruction: 'Activa el permiso de ubicación para guiarte en tiempo real.',
            }));
            setIsLoading(false);
          }
          return;
        }

        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (active) {
          setUserPos({
            latitude: current.coords.latitude,
            longitude: current.coords.longitude,
          });
        }

        subscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: 3000,
            distanceInterval: 5,
          },
          (loc) => {
            if (!active) return;
            setUserPos({
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            });
          },
        );
      } catch {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
      if (subscription) subscription.remove();
    };
  }, [visible, destLat, destLng]);

  useEffect(() => {
    if (!visible || !userPos || typeof destLat !== 'number' || typeof destLng !== 'number') return;

    let active = true;
    const url = `https://router.project-osrm.org/route/v1/foot/${userPos.longitude},${userPos.latitude};${destLng},${destLat}?overview=full&geometries=geojson&steps=true`;

    fetch(url)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const route = data?.routes?.[0];
        if (route?.geometry?.coordinates) {
          const latLngs = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
          const firstStep = route.legs?.[0]?.steps?.[0];
          const nextStep = route.legs?.[0]?.steps?.[1] || firstStep;
          setRouteInfo({
            distance: route.distance,
            duration: route.duration,
            instruction: buildStepInstruction(nextStep),
            coords: latLngs,
          });
          webViewRef.current?.injectJavaScript(
            `window.updateNavigation && window.updateNavigation(${userPos.latitude}, ${userPos.longitude}, ${JSON.stringify(latLngs)}); true;`,
          );
        }
      })
      .catch(() => {
        if (!active) return;
        webViewRef.current?.injectJavaScript(
          `window.updateNavigation && window.updateNavigation(${userPos.latitude}, ${userPos.longitude}, null); true;`,
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [visible, userPos, destLat, destLng]);

  if (typeof destLat !== 'number' || typeof destLng !== 'number') return null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
        <View style={styles.topPanel}>
          <View style={styles.headerRow}>
            <View style={styles.iconWrap}>
              <Ionicons name="navigate" size={20} color={colors.surface} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.destName} numberOfLines={1}>Ruta hacia {destName}</Text>
              <Text style={styles.instruction} numberOfLines={2}>{routeInfo.instruction}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} accessibilityLabel="Cerrar ruta">
              <Ionicons name="close" size={22} color={colors.brownDark} />
            </TouchableOpacity>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statBadge}>
              <Ionicons name="walk-outline" size={14} color={colors.primary} />
              <Text style={styles.statText}>{formatDurationLabel(routeInfo.duration)}</Text>
            </View>
            <View style={styles.statBadge}>
              <Ionicons name="resize-outline" size={14} color={colors.primary} />
              <Text style={styles.statText}>{formatDistanceLabel(routeInfo.distance)}</Text>
            </View>
            <View style={[styles.statBadge, styles.liveBadge]}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>En vivo</Text>
            </View>
          </View>
        </View>

        <View style={styles.mapContainer}>
          <WebView
            ref={webViewRef}
            source={{ html: buildMapHtml(destLat, destLng, destName) }}
            style={styles.map}
            javaScriptEnabled
            domStorageEnabled
            onLoadEnd={() => {
              if (userPos) {
                webViewRef.current?.injectJavaScript(
                  `window.updateNavigation && window.updateNavigation(${userPos.latitude}, ${userPos.longitude}, ${JSON.stringify(routeInfo.coords)}); true;`,
                );
              }
            }}
          />
          {isLoading ? (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  topPanel: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destName: {
    fontFamily: typography.fontFamily.extraBold,
    fontSize: typography.fontSize.md,
    color: colors.brownDark,
  },
  instruction: {
    fontFamily: typography.fontFamily.semiBold,
    fontSize: typography.fontSize.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 2,
  },
  statBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.background,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statText: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 12,
    color: colors.brownDark,
  },
  liveBadge: {
    backgroundColor: '#EFF6DA',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.success,
  },
  liveText: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 11,
    color: colors.success,
  },
  mapContainer: { flex: 1, position: 'relative' },
  map: { flex: 1 },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
