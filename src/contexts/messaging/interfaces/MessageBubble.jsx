import React, { useMemo, useState } from 'react';
import { Image, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors } from '../../../shared/interfaces/theme/colors.js';
import { typography } from '../../../shared/interfaces/theme/typography.js';
import { spacing } from '../../../shared/interfaces/theme/spacing.js';

function normalizeText(str) {
  return String(str ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function matchMentionedHuariques(content, candidates) {
  if (!content || !Array.isArray(candidates) || candidates.length === 0) return [];
  const normContent = normalizeText(content);
  const matched = [];
  const seen = new Set();

  for (const place of candidates) {
    if (!place?.name || seen.has(place.id)) continue;
    const normName = normalizeText(place.name);
    if (normName.length >= 3 && normContent.includes(normName)) {
      seen.add(place.id);
      matched.push(place);
    }
  }
  return matched;
}

function formatDistanceBadge(meters) {
  if (meters == null || !Number.isFinite(meters)) return null;
  return meters >= 1000 ? `a ${(meters / 1000).toFixed(1)} km` : `a ${Math.round(meters)} m`;
}

function SuggestedPlaceCard({ place }) {
  const navigation = useNavigation();
  const [imageFailed, setImageFailed] = useState(false);

  const distLabel = formatDistanceBadge(place.distanceMeters);
  const lat = place.coordinates?.lat ?? place.coordinates?.latitude;
  const lng = place.coordinates?.lng ?? place.coordinates?.longitude;
  const hasCoords = typeof lat === 'number' && typeof lng === 'number';

  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.cardThumbWrap}>
          {place.photo && !imageFailed ? (
            <Image
              source={{ uri: place.photo }}
              style={styles.cardThumb}
              resizeMode="cover"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <View style={styles.cardThumbPlaceholder}>
              <Ionicons name="restaurant-outline" size={26} color={colors.primary} />
            </View>
          )}
          {distLabel ? (
            <View style={styles.distancePill}>
              <Ionicons name="location-outline" size={10} color={colors.surface} />
              <Text style={styles.distancePillText}>{distLabel}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.cardBody}>
          <Text style={styles.cardName} numberOfLines={2}>{place.name}</Text>
          {place.address ? (
            <Text style={styles.cardAddress} numberOfLines={1}>{place.address}</Text>
          ) : null}
          <Text style={styles.cardMeta} numberOfLines={1}>
            {place.cuisineType || 'Criolla'} · {place.priceRange || 'Precio por confirmar'}
          </Text>
          <View style={[styles.statusBadge, place.isOpen ? styles.statusOpen : styles.statusClosed]}>
            <Ionicons
              name={place.isOpen ? 'checkmark' : 'close'}
              size={11}
              color={place.isOpen ? '#2E4A00' : colors.danger}
            />
            <Text style={[styles.statusText, place.isOpen ? styles.statusTextOpen : styles.statusTextClosed]}>
              {place.isOpen ? 'Abierto Ahora' : 'Cerrado'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.cardActions}>
        <TouchableOpacity
          style={styles.profileBtn}
          onPress={() =>
            navigation.navigate('HuariqueDetail', {
              id: place.id,
              distanceMeters: place.distanceMeters,
            })
          }
        >
          <Text style={styles.profileBtnText}>Ver perfil del huarique</Text>
        </TouchableOpacity>
        {hasCoords ? (
          <TouchableOpacity
            style={styles.routeBtn}
            onPress={() =>
              Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`)
            }
          >
            <Ionicons name="location-outline" size={14} color={colors.brownDark} />
            <Text style={styles.routeBtnText}>Cómo llegar</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

function parseReservationDraft(content, matchedPlaces) {
  const isReservationMsg =
    /reserva|pendiente de aprobaci[oó]n|gestiono tu reserva/i.test(content ?? '');
  if (!isReservationMsg) return null;

  const dateMatch = /(\d{2})\/(\d{2})\/(\d{4})/.exec(content ?? '');
  const suggestedDate = dateMatch ? `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}` : null;
  const timeMatch = /\b(\d{1,2}:\d{2})\b/.exec(content ?? '');
  const suggestedTime = timeMatch ? timeMatch[1].padStart(5, '0') : null;
  const partyMatch = /(\d+)\s*personas?/i.exec(content ?? '');
  const suggestedPartySize = partyMatch ? Number(partyMatch[1]) : null;
  const targetPlace = matchedPlaces?.[0] ?? null;

  return {
    huariqueId: targetPlace?.id ?? null,
    huariqueName: targetPlace?.name ?? 'Huarique seleccionado',
    suggestedDate,
    suggestedTime,
    suggestedPartySize,
    fromLia: true,
  };
}

export function MessageBubble({ message, nearbyPlaces = [] }) {
  const navigation = useNavigation();
  const isLia = message.isFromLia || message.sender === 'LIA';

  const suggested = useMemo(
    () => (isLia ? matchMentionedHuariques(message.content, nearbyPlaces) : []),
    [isLia, message.content, nearbyPlaces],
  );

  const reservationDraft = useMemo(
    () => (isLia ? parseReservationDraft(message.content, suggested) : null),
    [isLia, message.content, suggested],
  );

  if (isLia) {
    return (
      <View style={styles.liaRow}>
        <View style={styles.liaBubble}>
          <Text style={styles.liaAuthor}>Lía</Text>
          <Text style={styles.liaText}>{message.content}</Text>
          {suggested.length > 0 ? (
            <View style={styles.suggestedList}>
              {suggested.map((place) => (
                <SuggestedPlaceCard key={place.id} place={place} />
              ))}
            </View>
          ) : null}
          {reservationDraft ? (
            <TouchableOpacity
              style={styles.confirmReserveBtn}
              onPress={() => navigation.navigate('Reserve', reservationDraft)}
            >
              <Ionicons name="calendar-outline" size={15} color={colors.surface} />
              <Text style={styles.confirmReserveText}>Confirmar en Reservas</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.explorerRow}>
      <View style={styles.explorerBubble}>
        <Text style={styles.explorerAuthor}>Tú</Text>
        <Text style={styles.explorerText}>{message.content}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  liaRow: {
    flexDirection: 'row',
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
  },
  liaBubble: {
    backgroundColor: colors.surface,
    borderRadius: spacing.borderRadius.lg,
    borderTopLeftRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    width: '92%',
    shadowColor: colors.brownDark,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  liaAuthor: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 11,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  liaText: {
    fontFamily: typography.fontFamily.regular,
    fontSize: typography.fontSize.sm,
    color: colors.brownDark,
    lineHeight: 20,
  },
  suggestedList: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  card: {
    borderRadius: spacing.borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: spacing.sm,
  },
  cardTop: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  cardThumbWrap: {
    width: 96,
    height: 96,
    borderRadius: spacing.borderRadius.sm,
    overflow: 'hidden',
    backgroundColor: colors.peach,
    position: 'relative',
  },
  cardThumb: {
    width: '100%',
    height: '100%',
  },
  cardThumbPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  distancePill: {
    position: 'absolute',
    bottom: 5,
    left: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(28, 18, 12, 0.78)',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  distancePillText: {
    fontFamily: typography.fontFamily.semiBold,
    fontSize: 9,
    color: colors.surface,
  },
  cardBody: {
    flex: 1,
    justifyContent: 'space-between',
  },
  cardName: {
    fontFamily: typography.fontFamily.bold,
    fontSize: typography.fontSize.sm,
    color: colors.brownDark,
  },
  cardAddress: {
    fontFamily: typography.fontFamily.regular,
    fontSize: 11,
    color: colors.textSecondary,
  },
  cardMeta: {
    fontFamily: typography.fontFamily.regular,
    fontSize: 11,
    color: colors.textSecondary,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 2,
  },
  statusOpen: {
    backgroundColor: '#C8F06E',
  },
  statusClosed: {
    backgroundColor: '#FFE5E5',
  },
  statusText: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 10,
  },
  statusTextOpen: {
    color: '#2E4A00',
  },
  statusTextClosed: {
    color: colors.danger,
  },
  cardActions: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  profileBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: spacing.borderRadius.sm,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBtnText: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 11,
    color: colors.surface,
  },
  routeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: spacing.borderRadius.sm,
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: colors.surface,
  },
  routeBtnText: {
    fontFamily: typography.fontFamily.semiBold,
    fontSize: 11,
    color: colors.brownDark,
  },
  confirmReserveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: spacing.borderRadius.sm,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
  confirmReserveText: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 12,
    color: colors.surface,
  },
  explorerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
  },
  explorerBubble: {
    backgroundColor: colors.primary,
    borderRadius: spacing.borderRadius.lg,
    borderTopRightRadius: 6,
    padding: spacing.md,
    maxWidth: '78%',
  },
  explorerAuthor: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 11,
    color: '#FBE4D2',
    marginBottom: 4,
  },
  explorerText: {
    fontFamily: typography.fontFamily.regular,
    fontSize: typography.fontSize.sm,
    color: colors.surface,
    lineHeight: 20,
  },
});
