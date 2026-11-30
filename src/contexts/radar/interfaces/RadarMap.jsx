import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../../shared/interfaces/theme/colors.js';
import { typography } from '../../../shared/interfaces/theme/typography.js';
import { spacing } from '../../../shared/interfaces/theme/spacing.js';
import { RouteNavigationModal } from '../../../shared/interfaces/ui/RouteNavigationModal.jsx';

const DEFAULT_REGION = {
  latitude: -12.1403,
  longitude: -77.0219,
};

function toMapCoords(boundary) {
  if (!boundary || !Array.isArray(boundary)) return [];
  return boundary.map((pair) => [pair[0], pair[1]]);
}

function getDirectionsUrl(lat, lng) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

const LEAFLET_HTML = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #FFF1E8; }
    .foodly-user-pin {
      width: 16px; height: 16px; border-radius: 50%;
      background: #2563EB; border: 3px solid #FFFFFF;
      box-shadow: 0 2px 6px rgba(0,0,0,0.35);
    }
    .foodly-huarique-pin {
      width: 24px; height: 24px; border-radius: 50% 50% 50% 0;
      background: #964100; border: 2.5px solid #FFFFFF;
      transform: rotate(-45deg);
      box-shadow: 0 2px 6px rgba(0,0,0,0.35);
    }
    .foodly-huarique-pin.selected {
      background: #492906;
      width: 30px; height: 30px;
      border-width: 3px;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: false }).setView([${DEFAULT_REGION.latitude}, ${DEFAULT_REGION.longitude}], 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);
    var layerGroup = L.layerGroup().addTo(map);
    var lastFitKey = '';

    window.updateFoodlyMap = function(state) {
      if (!state) return;
      layerGroup.clearLayers();
      var points = [];

      (state.polygons || []).forEach(function(p) {
        if (!p.latLngs || p.latLngs.length === 0) return;
        L.polygon(p.latLngs, {
          color: '#964100',
          weight: p.highlight ? 2.5 : 1,
          fillColor: '#964100',
          fillOpacity: p.highlight ? 0.22 : 0.07,
          interactive: false
        }).addTo(layerGroup);
        p.latLngs.forEach(function(pt) { points.push(pt); });
      });

      if (state.userCoords && typeof state.userCoords.latitude === 'number') {
        var uLat = state.userCoords.latitude;
        var uLng = state.userCoords.longitude;
        points.push([uLat, uLng]);
        var userIcon = L.divIcon({
          className: '',
          html: '<div class="foodly-user-pin"></div>',
          iconSize: [22, 22],
          iconAnchor: [11, 11]
        });
        L.marker([uLat, uLng], { icon: userIcon, zIndexOffset: 500 })
          .bindTooltip('Tu ubicación', { direction: 'top' })
          .addTo(layerGroup);
      }

      var selectedPlace = null;
      (state.huariques || []).forEach(function(h) {
        if (typeof h.latitude !== 'number' || typeof h.longitude !== 'number') return;
        points.push([h.latitude, h.longitude]);
        var isSel = state.selectedId === h.id;
        if (isSel) selectedPlace = h;

        var pinIcon = L.divIcon({
          className: '',
          html: '<div class="foodly-huarique-pin' + (isSel ? ' selected' : '') + '"></div>',
          iconSize: isSel ? [30, 30] : [24, 24],
          iconAnchor: isSel ? [15, 30] : [12, 24]
        });
        var marker = L.marker([h.latitude, h.longitude], {
          icon: pinIcon,
          zIndexOffset: isSel ? 1000 : 100
        }).addTo(layerGroup);
        marker.bindTooltip(h.name || 'Huarique', { direction: 'top', offset: [0, -20] });
        marker.on('click', function() {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'select', id: h.id }));
          }
        });
      });

      if (selectedPlace && state.userCoords) {
        var routePts = [
          [state.userCoords.latitude, state.userCoords.longitude],
          [selectedPlace.latitude, selectedPlace.longitude]
        ];
        L.polyline(routePts, {
          color: '#492906',
          weight: 4,
          dashArray: '8 8'
        }).addTo(layerGroup);
        map.fitBounds(L.latLngBounds(routePts), { padding: [44, 44], maxZoom: 17 });
        lastFitKey = 'route:' + selectedPlace.id;
        return;
      }

      var focusPoints = [];
      if (state.userCoords && typeof state.userCoords.latitude === 'number') {
        focusPoints.push([state.userCoords.latitude, state.userCoords.longitude]);
      }
      (state.huariques || []).forEach(function(h) {
        if (typeof h.latitude === 'number' && typeof h.longitude === 'number') {
          focusPoints.push([h.latitude, h.longitude]);
        }
      });

      var fitKey = (state.userCoords ? state.userCoords.latitude + ',' + state.userCoords.longitude : '') + ':' + (state.huariques || []).length;
      if (focusPoints.length > 1 && fitKey !== lastFitKey) {
        map.fitBounds(L.latLngBounds(focusPoints), { padding: [40, 40], maxZoom: 17 });
        if (map.getZoom() < 15) map.setZoom(16);
        lastFitKey = fitKey;
      } else if (state.userCoords && fitKey !== lastFitKey) {
        map.setView([state.userCoords.latitude, state.userCoords.longitude], 16);
        lastFitKey = fitKey;
      }
    };
  </script>
</body>
</html>`;

export function RadarMap({
  huariques,
  coverageZone,
  userCoords,
  h3Index,
  selectedId,
  onSelectHuarique,
}) {
  const webViewRef = useRef(null);

  const mapState = useMemo(() => {
    const polygons = [];
    const centralBoundary = coverageZone?.boundaries?.[coverageZone?.centralCell]
      ? toMapCoords(coverageZone.boundaries[coverageZone.centralCell])
      : null;
    if (centralBoundary?.length) {
      polygons.push({ id: 'central', latLngs: centralBoundary, highlight: true });
    }
    for (const cellIndex of coverageZone?.neighborCells ?? []) {
      const coords = toMapCoords(coverageZone?.boundaries?.[cellIndex] ?? []);
      if (coords.length) {
        polygons.push({ id: cellIndex, latLngs: coords, highlight: false });
      }
    }

    const mappedHuariques = (huariques ?? []).map((h) => ({
      id: h.id,
      name: h.name,
      latitude: h.coordinates?.lat ?? h.coordinates?.latitude ?? null,
      longitude: h.coordinates?.lng ?? h.coordinates?.longitude ?? null,
    }));

    return {
      userCoords: userCoords ?? DEFAULT_REGION,
      polygons,
      huariques: mappedHuariques,
      selectedId: selectedId ?? null,
    };
  }, [huariques, coverageZone, userCoords, selectedId]);

  const syncMap = () => {
    const payload = JSON.stringify(mapState);
    webViewRef.current?.injectJavaScript(
      `window.updateFoodlyMap && window.updateFoodlyMap(${payload}); true;`,
    );
  };

  useEffect(() => {
    syncMap();
  }, [mapState]);

  const selectedHuarique = useMemo(
    () => (huariques ?? []).find((h) => h.id === selectedId) ?? null,
    [huariques, selectedId],
  );

  const selectedLat = selectedHuarique?.coordinates?.lat ?? selectedHuarique?.coordinates?.latitude;
  const selectedLng = selectedHuarique?.coordinates?.lng ?? selectedHuarique?.coordinates?.longitude;

  const [routeOpen, setRouteOpen] = useState(false);

  // Route action bar when a huarique is selected
  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        source={{ html: LEAFLET_HTML }}
        style={styles.webview}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        onLoadEnd={syncMap}
        onMessage={(event) => {
          try {
            const msg = JSON.parse(event.nativeEvent.data);
            if (msg?.type === 'select' && msg.id) {
              onSelectHuarique?.(msg.id);
            }
          } catch {
            // ignore non-JSON messages
          }
        }}
      />

      {/* Zona Caliente badge */}
      <View style={styles.zoneBadge}>
        <Text style={styles.zoneBadgeText}>
          Zona Caliente: {huariques?.length ?? 0} huariques activos
        </Text>
      </View>

      {/* H3 index label */}
      {h3Index ? (
        <View style={styles.h3Label}>
          <Text style={styles.h3Text} numberOfLines={1}>{h3Index}</Text>
        </View>
      ) : null}

      {/* Route action bar when a huarique is selected */}
      {selectedHuarique && typeof selectedLat === 'number' && typeof selectedLng === 'number' ? (
        <View style={styles.routeBar}>
          <View style={styles.routeBarInfo}>
            <Ionicons name="navigate" size={14} color={colors.primary} />
            <Text style={styles.routeBarText} numberOfLines={1}>
              Ruta hacia {selectedHuarique.name}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.directionsBtn}
            onPress={() => setRouteOpen(true)}
          >
            <Text style={styles.directionsBtnText}>Cómo llegar</Text>
            <Ionicons name="navigate-outline" size={13} color={colors.surface} />
          </TouchableOpacity>
        </View>
      ) : null}

      <RouteNavigationModal
        visible={routeOpen}
        destination={
          selectedHuarique && typeof selectedLat === 'number' && typeof selectedLng === 'number'
            ? { latitude: selectedLat, longitude: selectedLng, name: selectedHuarique.name }
            : null
        }
        onClose={() => setRouteOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.peach,
  },
  webview: {
    flex: 1,
    backgroundColor: colors.peach,
  },
  zoneBadge: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: spacing.borderRadius.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  zoneBadgeText: {
    fontFamily: typography.fontFamily.semiBold,
    fontSize: typography.fontSize.xs,
    color: colors.brownDark,
  },
  h3Label: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    backgroundColor: 'rgba(73, 41, 6, 0.78)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: spacing.borderRadius.sm,
    maxWidth: 150,
  },
  h3Text: {
    fontFamily: typography.fontFamily.regular,
    fontSize: 10,
    color: colors.surface,
  },
  routeBar: {
    position: 'absolute',
    bottom: spacing.sm,
    left: spacing.sm,
    right: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: spacing.borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 4,
  },
  routeBarInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  routeBarText: {
    flex: 1,
    fontFamily: typography.fontFamily.semiBold,
    fontSize: typography.fontSize.xs,
    color: colors.brownDark,
  },
  directionsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: spacing.borderRadius.sm,
  },
  directionsBtnText: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 11,
    color: colors.surface,
  },
});
