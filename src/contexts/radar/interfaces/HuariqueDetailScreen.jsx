import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../../shared/interfaces/ui/Button.jsx';
import { Card } from '../../../shared/interfaces/ui/Card.jsx';
import { ErrorState } from '../../../shared/interfaces/ui/ErrorState.jsx';
import { colors } from '../../../shared/interfaces/theme/colors.js';
import { spacing } from '../../../shared/interfaces/theme/spacing.js';
import { typography } from '../../../shared/interfaces/theme/typography.js';
import { DEMO_HUARIQUES } from '../../../shared/demo/demoHuariques.js';
import { useDemoData } from '../../../app/providers/DemoDataProvider.jsx';
import { useDependencies } from '../../../app/providers/DependencyProvider.jsx';
import { useReviews } from '../../community/interfaces/useReviews.js';
import { useFavorites } from '../../community/interfaces/useFavorites.js';
import { RouteNavigationModal } from '../../../shared/interfaces/ui/RouteNavigationModal.jsx';
import { ENABLE_ROUTES } from '../../../shared/featureFlags.js';
import { API_BASE_URL } from '../../../shared/infrastructure/config.js';

function resolveImageUrl(url) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  const base = (API_BASE_URL || '').replace(/\/+$/, '');
  return `${base}${url.startsWith('/') ? url : `/${url}`}`;
}

const CUISINE_LABELS = Object.freeze({
  CRIOLLA: 'Criolla',
  MARINA: 'Marina',
  CHIFA: 'Chifa',
  OTHER: 'Otros',
});

const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function formatSchedule(openingSchedule) {
  const items = openingSchedule?.items ?? openingSchedule ?? [];
  if (!Array.isArray(items) || items.length === 0) return 'Horario por confirmar';
  const first = items[0];
  if (items.length === 1) {
    return `${DAY_NAMES[first.dayOfWeek] ?? ''} ${first.openTime} - ${first.closeTime}`.trim();
  }
  return `${first.openTime} - ${first.closeTime}`;
}

function formatPriceRange(priceRange) {
  if (!priceRange) return 'S/ —';
  if (typeof priceRange === 'string') return priceRange;
  const min = Number(priceRange.min);
  const max = Number(priceRange.max);
  if (Number.isFinite(min) && Number.isFinite(max)) {
    return min === max ? `S/ ${min}` : `S/ ${min} - S/ ${max}`;
  }
  return 'S/ —';
}

function mapRealHuariqueToView(huarique, menu, distanceMeters) {
  const cuisineLabel = CUISINE_LABELS[huarique.cuisineType] ?? huarique.cuisineType ?? 'Criolla';
  const isOpen =
    typeof huarique.openStatus?.isOpen === 'function'
      ? huarique.openStatus.isOpen()
      : huarique.openStatus?.value === 'OPEN';

  const dishes = (menu?.categories ?? []).flatMap((cat) =>
    (cat.dishes ?? []).map((dish) => ({
      id: dish.id,
      name: dish.name,
      description: dish.description || cat.name || '',
      price: Number(dish.price?.amount ?? dish.price ?? 0).toFixed(2),
      photoUri: resolveImageUrl(dish.photoUri ?? dish.images?.[0]?.url ?? null),
      tag: dish.available === false ? 'Agotado' : cat.name || 'Carta',
      recommended: false,
      available: dish.available !== false,
    })),
  );

  return {
    id: huarique.id,
    name: huarique.name,
    category: cuisineLabel,
    photo: huarique.photoUris?.[0] ?? null,
    rating: 4.8,
    reviewCount: 0,
    priceRange: formatPriceRange(huarique.priceRange),
    address: huarique.address || 'Lima',
    location: huarique.location ?? null,
    distanceMeters: distanceMeters ?? null,
    openHours: formatSchedule(huarique.openingSchedule),
    isOpen,
    capacity: null,
    description: `${cuisineLabel} · ${isOpen ? 'Abierto ahora' : 'Cerrado'}`,
    tags: huarique.tags ?? [],
    dishes,
    reviews: [],
  };
}

export function HuariqueDetailScreen() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const { id, distanceMeters } = params ?? {};
  const container = useDependencies();
  const useMockBusiness = container.mockFlags?.business ?? true;
  const useMockCommunity = container.mockFlags?.community ?? true;

  const demoData = useDemoData();
  const communityFavorites = useFavorites();
  const isFavorite = useMockCommunity ? demoData.isFavorite : communityFavorites.isFavorite;
  const toggleFavorite = useMockCommunity ? demoData.toggleFavorite : communityFavorites.toggleFavorite;
  const { reviews: backendReviews, isLoading: isLoadingReviews, loadReviews } = useReviews();
  const [imageFailed, setImageFailed] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);

  useEffect(() => {
    if (!useMockCommunity && id) {
      loadReviews(id);
    }
  }, [useMockCommunity, id, loadReviews]);
  const [place, setPlace] = useState(() =>
    useMockBusiness ? DEMO_HUARIQUES.find((item) => item.id === id) ?? DEMO_HUARIQUES[0] : null,
  );
  const [isLoading, setIsLoading] = useState(!useMockBusiness);
  const [error, setError] = useState(null);

  const loadReal = useCallback(async () => {
    if (useMockBusiness || !id) return;
    setIsLoading(true);
    setError(null);
    try {
      const huarique = await container.business.getHuariqueHandler.execute({ huariqueId: id });
      let menu = null;
      try {
        menu = await container.business.getHuariqueMenuHandler.execute({ huariqueId: id });
      } catch (menuErr) {
        if (menuErr?.status !== 404 && menuErr?.code !== 'NOT_FOUND') {
          menu = null;
        }
      }
      setPlace(mapRealHuariqueToView(huarique, menu, distanceMeters));
    } catch (err) {
      setError(err?.message || 'No se pudo cargar el huarique.');
    } finally {
      setIsLoading(false);
    }
  }, [useMockBusiness, id, distanceMeters, container]);

  useEffect(() => {
    if (!useMockBusiness) {
      loadReal();
    }
  }, [useMockBusiness, loadReal]);

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.screen, styles.centerState]} edges={['top', 'left', 'right']}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Cargando huarique...</Text>
      </SafeAreaView>
    );
  }

  if (error || !place) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
        <ErrorState message={error || 'Huarique no encontrado.'} onRetry={loadReal} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          {!place.photo || imageFailed ? (
            <View style={styles.heroPlaceholder}>
              <Ionicons name="restaurant-outline" size={54} color={colors.primary} />
              <Text style={styles.heroPlaceholderText}>Sin foto</Text>
            </View>
          ) : (
            <Image source={{ uri: place.photo }} style={styles.heroImage} onError={() => setImageFailed(true)} />
          )}
          <View style={styles.heroShade} />
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={colors.brownDark} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.favoriteButton} onPress={() => toggleFavorite(place.id)}>
            <Ionicons name={isFavorite(place.id) ? 'heart' : 'heart-outline'} size={22} color={isFavorite(place.id) ? colors.danger : colors.brownDark} />
          </TouchableOpacity>
          <View style={styles.heroCopy}>
            <Text style={styles.heroCategory}>
              {place.category.toUpperCase()}
              {useMockBusiness ? ' · DEMO' : ''}
            </Text>
            <Text style={styles.heroTitle}>{place.name}</Text>
            <View style={styles.heroMeta}>
              <Ionicons name="star" size={15} color="#FFB020" />
              <Text style={styles.heroMetaText}>
                {!useMockCommunity
                  ? backendReviews.length > 0
                    ? `${(backendReviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) / backendReviews.length).toFixed(1)} (${backendReviews.length} reseña${backendReviews.length === 1 ? '' : 's'})`
                    : 'Sin reseñas aún'
                  : `${place.rating} (${place.reviewCount} reseñas)`}
              </Text>
              <Text style={styles.heroMetaText}>· {place.priceRange}</Text>
            </View>
          </View>
        </View>

        <View style={styles.content}>
          <Card style={styles.locationCard}>
            <View style={styles.locationRow}>
              <View style={styles.locationIcon}>
                <Ionicons name="location" size={18} color={colors.primary} />
              </View>
              <View style={styles.locationCopy}>
                <Text style={styles.address}>{place.address}</Text>
                {place.distanceMeters != null ? (
                  <Text style={styles.distance}>{Math.round(place.distanceMeters)} m de tu punto de partida</Text>
                ) : null}
              </View>
            </View>
            <View style={styles.infoRow}>
              <Info icon="time-outline" label="Horario" value={place.openHours} />
              {place.capacity ? (
                <Info icon="people-outline" label="Aforo" value={`${place.capacity} personas`} />
              ) : (
                <Info
                  icon={place.isOpen ? 'checkmark-circle-outline' : 'close-circle-outline'}
                  label="Estado"
                  value={place.isOpen ? 'Abierto' : 'Cerrado'}
                />
              )}
            </View>
          </Card>

          <SectionTitle title="Un poquito de sabor" subtitle={place.description} />
          {place.tags?.length > 0 ? (
            <View style={styles.tags}>
              {place.tags.map((tag) => (
                <View key={tag} style={styles.tag}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <SectionTitle
            title="Platos del día"
            subtitle={useMockBusiness ? 'Precios y platos de muestra' : 'Carta del huarique'}
          />
          {place.dishes?.length > 0 ? (
            place.dishes.map((dish, idx) => (
              <Card key={dish.id || `${dish.name}-${idx}`} style={styles.dishCard}>
                <DishThumbnail uri={dish.photoUri} />
                <View style={styles.dishCopy}>
                  <Text style={styles.dishName}>{dish.name}</Text>
                  {dish.description ? <Text style={styles.dishDescription}>{dish.description}</Text> : null}
                  <Text style={styles.dishTag}>
                    {dish.tag}
                    {dish.recommended ? ' · Recomendado' : ''}
                  </Text>
                </View>
                <Text style={styles.dishPrice}>S/ {dish.price}</Text>
              </Card>
            ))
          ) : (
            <Card style={styles.reviewCard}>
              <Text style={styles.reviewText}>Este huarique aún no tiene platos publicados en su carta.</Text>
            </Card>
          )}

          <SectionTitle
            title="Reputación y reseñas"
            subtitle={
              useMockCommunity
                ? 'Opiniones de visitantes'
                : backendReviews.length > 0
                  ? `${(backendReviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) / backendReviews.length).toFixed(1)} ★ · ${backendReviews.length} reseña${backendReviews.length === 1 ? '' : 's'}`
                  : 'Opiniones verificadas'
            }
          />
          {!useMockCommunity ? (
            isLoadingReviews ? (
              <Card style={styles.reviewCard}>
                <Text style={styles.reviewText}>Cargando reseñas...</Text>
              </Card>
            ) : backendReviews.length > 0 ? (
              backendReviews.map((review, idx) => {
                const author = review.explorerName || review.explorerId || 'Explorador';
                const initials = author.slice(0, 2).toUpperCase();
                return (
                  <Card key={review.reviewId || review.id || idx} style={styles.reviewCard}>
                    <View style={styles.reviewHeader}>
                      <View style={styles.reviewAvatar}>
                        <Text style={styles.reviewInitial}>{initials}</Text>
                      </View>
                      <View style={styles.reviewIdentity}>
                        <Text style={styles.reviewName}>{author}</Text>
                        <Text style={styles.reviewNeighborhood}>Reserva verificada</Text>
                      </View>
                      <Text style={styles.reviewStars}>{'★'.repeat(Math.max(1, Math.min(5, Number(review.rating) || 5)))}</Text>
                    </View>
                    <Text style={styles.reviewText}>“{review.comment}”</Text>
                  </Card>
                );
              })
            ) : (
              <Card style={styles.reviewCard}>
                <Text style={styles.reviewText}>Aún no hay reseñas. ¡Reserva y sé el primero en opinar!</Text>
              </Card>
            )
          ) : place.reviews?.length > 0 ? (
            place.reviews.map((review) => (
              <Card key={review.name} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <View style={styles.reviewAvatar}>
                    <Text style={styles.reviewInitial}>
                      {review.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}
                    </Text>
                  </View>
                  <View style={styles.reviewIdentity}>
                    <Text style={styles.reviewName}>{review.name}</Text>
                    <Text style={styles.reviewNeighborhood}>{review.neighborhood} · Reseña demo</Text>
                  </View>
                  <Text style={styles.reviewStars}>{'★'.repeat(review.rating)}</Text>
                </View>
                <Text style={styles.reviewText}>“{review.text}”</Text>
              </Card>
            ))
          ) : null}

          {(useMockBusiness || useMockCommunity) ? (
            <View style={styles.demoNotice}>
              <Ionicons name="sparkles-outline" size={17} color={colors.primary} />
              <Text style={styles.demoNoticeText}>
                {useMockBusiness
                  ? 'Menú, precios, horario y reseñas son contenido de demostración.'
                  : 'La información y carta vienen del backend; las reseñas y favoritos están en modo local.'}
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <View style={styles.bottomActions}>
        <Button
          title="Reservar Mesa con Lía"
          onPress={() =>
            navigation.navigate('Reserve', {
              huariqueId: place.id,
              huariqueName: place.name,
              dishes: place.dishes ?? [],
              location: place.location ?? null,
              fromLia: true,
            })
          }
          icon={<Ionicons name="calendar-outline" size={19} color={colors.surface} />}
          style={styles.reserveButton}
        />
        <TouchableOpacity
          style={styles.routeButton}
          accessibilityLabel="Preguntar a Lía"
          onPress={() => navigation.navigate('LiaChat', { restaurantId: place.id })}
        >
          <Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.primary} />
        </TouchableOpacity>
        {(place.location?.latitude != null && place.location?.longitude != null) ? (
          <TouchableOpacity
            style={styles.routeButton}
            accessibilityLabel="Ver ruta en el mapa"
            onPress={() => setRouteOpen(true)}
          >
            <Ionicons name="navigate-outline" size={22} color={colors.primary} />
          </TouchableOpacity>
        ) : null}
      </View>

      <RouteNavigationModal
        visible={routeOpen}
        destination={
          place.location?.latitude != null && place.location?.longitude != null
            ? { latitude: place.location.latitude, longitude: place.location.longitude, name: place.name }
            : null
        }
        onClose={() => setRouteOpen(false)}
      />
    </SafeAreaView>
  );
}

function DishThumbnail({ uri }) {
  const [failed, setFailed] = useState(false);
  if (!uri || failed) {
    return (
      <View style={styles.dishIcon}>
        <Ionicons name="restaurant-outline" size={23} color={colors.primary} />
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={styles.dishImage}
      resizeMode="cover"
      onError={() => setFailed(true)}
    />
  );
}

function SectionTitle({ title, subtitle }) {
  return (
    <View style={styles.sectionTitleWrap}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

function Info({ icon, label, value }) {
  return (
    <View style={styles.infoItem}>
      <Ionicons name={icon} size={16} color={colors.primary} />
      <View style={styles.infoCopy}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centerState: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  loadingText: { color: colors.textSecondary, fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.sm },
  hero: { height: 310, position: 'relative', backgroundColor: colors.peach },
  heroImage: { width: '100%', height: '100%' },
  heroPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  heroPlaceholderText: { color: colors.textSecondary, fontFamily: typography.fontFamily.semiBold },
  heroShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.28)' },
  backButton: { position: 'absolute', top: 48, left: spacing.md, width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  favoriteButton: { position: 'absolute', top: 48, right: spacing.md, width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  heroCopy: { position: 'absolute', bottom: spacing.lg, left: spacing.lg, right: spacing.lg },
  heroCategory: { color: colors.successLight, fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.xs, letterSpacing: 0.6 },
  heroTitle: { marginTop: 5, color: colors.surface, fontFamily: typography.fontFamily.bold, fontSize: 26 },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  heroMetaText: { color: colors.surface, fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.xs },
  content: { padding: spacing.md, paddingBottom: 18 },
  locationCard: { padding: spacing.md, marginTop: spacing.sm },
  locationRow: { flexDirection: 'row', alignItems: 'center' },
  locationIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.peach, alignItems: 'center', justifyContent: 'center' },
  locationCopy: { flex: 1, marginLeft: spacing.sm },
  address: { color: colors.brownDark, fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.sm },
  distance: { marginTop: 2, color: colors.textSecondary, fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.xs },
  infoRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  infoItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: spacing.sm, borderRadius: spacing.borderRadius.md, backgroundColor: colors.peach },
  infoCopy: { flex: 1 },
  infoLabel: { color: colors.textSecondary, fontFamily: typography.fontFamily.regular, fontSize: 10 },
  infoValue: { marginTop: 2, color: colors.brownDark, fontFamily: typography.fontFamily.semiBold, fontSize: 11 },
  sectionTitleWrap: { marginTop: spacing.lg, marginBottom: spacing.sm },
  sectionTitle: { color: colors.brownDark, fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.lg },
  sectionSubtitle: { marginTop: 3, color: colors.textSecondary, fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.xs, lineHeight: 18 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tag: { paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: 14, backgroundColor: colors.peach },
  tagText: { color: colors.primary, fontFamily: typography.fontFamily.semiBold, fontSize: 10 },
  dishCard: { flexDirection: 'row', alignItems: 'center', padding: spacing.sm, marginBottom: spacing.sm },
  dishIcon: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', borderRadius: spacing.borderRadius.md, backgroundColor: colors.peach },
  dishImage: { width: 64, height: 64, borderRadius: spacing.borderRadius.md, backgroundColor: colors.peach },
  dishCopy: { flex: 1, marginHorizontal: spacing.sm },
  dishName: { color: colors.brownDark, fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.xs },
  dishDescription: { marginTop: 3, color: colors.textSecondary, fontFamily: typography.fontFamily.regular, fontSize: 10, lineHeight: 15 },
  dishTag: { marginTop: 4, color: colors.success, fontFamily: typography.fontFamily.semiBold, fontSize: 9 },
  dishPrice: { alignSelf: 'flex-start', color: colors.primary, fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.sm },
  reviewCard: { padding: spacing.md, marginBottom: spacing.sm },
  reviewHeader: { flexDirection: 'row', alignItems: 'center' },
  reviewAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.peach, alignItems: 'center', justifyContent: 'center' },
  reviewInitial: { color: colors.primary, fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.xs },
  reviewIdentity: { flex: 1, marginLeft: spacing.sm },
  reviewName: { color: colors.brownDark, fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.xs },
  reviewNeighborhood: { marginTop: 2, color: colors.textSecondary, fontFamily: typography.fontFamily.regular, fontSize: 10 },
  reviewStars: { color: colors.warning, fontSize: 12 },
  reviewText: { marginTop: spacing.sm, color: colors.textPrimary, fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.xs, lineHeight: 18 },
  demoNotice: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md, padding: spacing.md, borderRadius: spacing.borderRadius.md, backgroundColor: colors.peach },
  demoNoticeText: { flex: 1, color: colors.textSecondary, fontFamily: typography.fontFamily.regular, fontSize: 10, lineHeight: 15 },
  bottomActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  reserveButton: { flex: 1 },
  routeButton: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: spacing.borderRadius.lg, backgroundColor: colors.peach },
});
