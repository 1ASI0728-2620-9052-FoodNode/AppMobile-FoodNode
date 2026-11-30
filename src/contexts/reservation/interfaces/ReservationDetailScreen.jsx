import React, { useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import { colors } from '../../../shared/interfaces/theme/colors.js';
import { spacing } from '../../../shared/interfaces/theme/spacing.js';
import { typography } from '../../../shared/interfaces/theme/typography.js';
import { Card } from '../../../shared/interfaces/ui/Card.jsx';
import { Button } from '../../../shared/interfaces/ui/Button.jsx';
import { useDemoData } from '../../../app/providers/DemoDataProvider.jsx';
import { useReviews } from '../../community/interfaces/useReviews.js';
import { ReviewModal } from '../../community/interfaces/ReviewModal.jsx';
import { RouteNavigationModal } from '../../../shared/interfaces/ui/RouteNavigationModal.jsx';

const STATUS_META = {
  pending: {
    label: 'Pendiente',
    copy: 'Esperando la aprobación del huarique.',
    bg: '#FFF0E5',
    color: colors.primary,
    icon: 'time-outline',
  },
  approved: {
    label: 'Aprobada',
    copy: '¡Tu mesa está confirmada! Presenta este pase al llegar.',
    bg: '#EFF6DA',
    color: colors.success,
    icon: 'checkmark-circle',
  },
  rejected: {
    label: 'Rechazada',
    copy: 'El huarique no pudo aceptar esta reserva. Prueba con otra fecha u hora.',
    bg: '#FFF0F0',
    color: colors.danger,
    icon: 'close-circle',
  },
};

export function ReservationDetailScreen() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const { reservations } = useDemoData();
  const { publishReview, isLoading: isPublishingReview } = useReviews();
  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);

  const reservation = reservations.find((r) => r.id === params?.id) ?? params?.reservation ?? null;

  if (!reservation) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={colors.brownDark} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Tu reserva</Text>
        </View>
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No encontramos esta reserva.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const st = STATUS_META[reservation.status] || STATUS_META.pending;
  const canRoute = reservation.status === 'approved' || reservation.status === 'confirmed';
  const lat = reservation.location?.latitude;
  const lng = reservation.location?.longitude;
  const hasCoords = typeof lat === 'number' && typeof lng === 'number';
  const qrValue = `foodly://reservation/${reservation.id}?code=${reservation.code}`;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={colors.brownDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Tu reserva</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.statusRow}>
          <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
            <Ionicons name={st.icon} size={15} color={st.color} />
            <Text style={[styles.statusText, { color: st.color }]}>{st.label}</Text>
          </View>
          <Text style={styles.statusCopy}>{st.copy}</Text>
        </View>

        <View style={styles.passCard}>
          <View style={styles.passLeft}>
            <Text style={styles.passEyebrow}>PASE DIGITAL</Text>
            <Text style={styles.passPlace}>{reservation.huariqueName || 'Huarique'}</Text>
            <Text style={styles.passCode}>{reservation.code}</Text>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Fecha</Text>
              <Text style={styles.detailValue}>{reservation.date}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Hora</Text>
              <Text style={styles.detailValue}>{reservation.time}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Personas</Text>
              <Text style={styles.detailValue}>{reservation.partySize ?? reservation.party ?? 2}</Text>
            </View>
          </View>

          <View style={styles.qrWrap}>
            <QRCode value={qrValue} size={108} color={colors.brownDark} backgroundColor={colors.surface} />
          </View>
        </View>

        {reservation.notes ? (
          <Card style={styles.notesCard}>
            <Text style={styles.notesLabel}>Notas</Text>
            <Text style={styles.notesText}>{reservation.notes}</Text>
          </Card>
        ) : null}

        <View style={styles.actions}>
          <Button
            title="Ir en Ruta"
            disabled={!canRoute || !hasCoords}
            onPress={() => {
              if (hasCoords) {
                setRouteOpen(true);
              }
            }}
            icon={<Ionicons name="location-outline" size={18} color={colors.surface} />}
          />
          {!canRoute ? (
            <Text style={styles.routeHint}>“Ir en Ruta” se habilita cuando el huarique aprueba tu reserva.</Text>
          ) : (
            <Button
              title="Dejar reseña"
              variant="outline"
              onPress={() => setReviewModalVisible(true)}
              icon={<Ionicons name="star-outline" size={18} color={colors.primary} />}
            />
          )}
        </View>

        <Button
          title="Ver todas mis reservas"
          variant="outline"
          onPress={() => navigation.navigate('Reservas')}
        />
      </ScrollView>

      <ReviewModal
        visible={reviewModalVisible}
        huariqueName={reservation.huariqueName}
        isLoading={isPublishingReview}
        onClose={() => setReviewModalVisible(false)}
        onSubmit={async ({ rating, comment }) => {
          await publishReview({
            huariqueId: reservation.huariqueId || reservation.businessId,
            reservationId: reservation.id,
            rating,
            comment,
          });
          setReviewModalVisible(false);
          Alert.alert('¡Gracias!', 'Tu reseña fue publicada.');
        }}
      />

      <RouteNavigationModal
        visible={routeOpen}
        destination={hasCoords ? { latitude: lat, longitude: lng, name: reservation.huariqueName } : null}
        onClose={() => setRouteOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: typography.fontFamily.extraBold, fontSize: typography.fontSize.lg, color: colors.brownDark },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  emptyText: { fontFamily: typography.fontFamily.semiBold, color: colors.textSecondary },
  content: { padding: spacing.lg, gap: spacing.md },
  statusRow: { gap: spacing.xs },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusText: { fontFamily: typography.fontFamily.bold, fontSize: 12 },
  statusCopy: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary },
  passCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: spacing.borderRadius.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    padding: spacing.lg,
    gap: spacing.md,
  },
  passLeft: { flex: 1, gap: 4 },
  passEyebrow: { fontFamily: typography.fontFamily.bold, fontSize: 10, color: colors.textSecondary, letterSpacing: 1 },
  passPlace: { fontFamily: typography.fontFamily.extraBold, fontSize: typography.fontSize.lg, color: colors.brownDark },
  passCode: {
    fontFamily: typography.fontFamily.extraBold,
    fontSize: 20,
    color: colors.primary,
    letterSpacing: 1.5,
    marginVertical: 4,
  },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  detailLabel: { fontFamily: typography.fontFamily.regular, fontSize: 12, color: colors.textSecondary },
  detailValue: { fontFamily: typography.fontFamily.semiBold, fontSize: 12, color: colors.brownDark },
  qrWrap: {
    padding: 8,
    backgroundColor: colors.surface,
    borderRadius: spacing.borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  notesCard: { padding: spacing.md },
  notesLabel: { fontFamily: typography.fontFamily.bold, fontSize: 11, color: colors.textSecondary, marginBottom: 4 },
  notesText: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.brownDark },
  actions: { gap: spacing.xs },
  routeHint: { fontFamily: typography.fontFamily.regular, fontSize: 11, color: colors.textSecondary },
});
