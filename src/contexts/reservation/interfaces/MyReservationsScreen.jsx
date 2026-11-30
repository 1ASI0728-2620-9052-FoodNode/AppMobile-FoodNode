import React, { useCallback } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../../shared/interfaces/theme/colors.js';
import { spacing } from '../../../shared/interfaces/theme/spacing.js';
import { typography } from '../../../shared/interfaces/theme/typography.js';
import { Card } from '../../../shared/interfaces/ui/Card.jsx';
import { EmptyState } from '../../../shared/interfaces/ui/EmptyState.jsx';
import { useDemoData } from '../../../app/providers/DemoDataProvider.jsx';

const STATUS_STYLE = {
  pending: { label: 'Pendiente de aprobación', bg: '#FFF0E5', text: colors.primary, icon: 'time-outline' },
  approved: { label: 'Reserva aprobada', bg: '#EFF6DA', text: colors.success, icon: 'checkmark-circle' },
  rejected: { label: 'Rechazada', bg: '#FFF0F0', text: colors.danger, icon: 'close-circle' },
  confirmed: { label: 'Confirmada', bg: '#EFF6DA', text: colors.success, icon: 'checkmark-circle' },
};

export function MyReservationsScreen() {
  const navigation = useNavigation();
  const { reservations, refreshMyReservations } = useDemoData();

  useFocusEffect(
    useCallback(() => {
      refreshMyReservations().catch(() => {});
    }, [refreshMyReservations]),
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>TUS MESAS</Text>
          <Text style={styles.title}>Mis reservas</Text>
        </View>
        <View style={styles.countBadge}>
          <Text style={styles.count}>{reservations.length}</Text>
        </View>
      </View>

      {reservations.length === 0 ? (
        <EmptyState
          icon="calendar-outline"
          title="No tienes reservas aún"
          subtitle="Elige un huarique en el Radar o pídele a Lía que te ayude a reservar."
          action={{ label: 'Explorar Radar', onPress: () => navigation.navigate('Radar') }}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {reservations.map((item) => {
            const st = STATUS_STYLE[item.status] || STATUS_STYLE.pending;
            return (
              <Card key={item.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.iconWrap}>
                    <Ionicons name="restaurant" size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.placeName}>{item.huariqueName || item.restaurantName || 'Huarique'}</Text>
                    <Text style={styles.code}>Código: {item.code}</Text>
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <View style={styles.metaItem}>
                    <Ionicons name="calendar-outline" size={14} color={colors.primary} />
                    <Text style={styles.metaText}>{item.date}</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons name="time-outline" size={14} color={colors.primary} />
                    <Text style={styles.metaText}>{item.time}</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons name="people-outline" size={14} color={colors.primary} />
                    <Text style={styles.metaText}>{item.partySize ?? item.party ?? 2} pers.</Text>
                  </View>
                </View>

                {item.notes ? <Text style={styles.notes}>“{item.notes}”</Text> : null}

                <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                  <Ionicons name={st.icon} size={15} color={st.text} />
                  <Text style={[styles.statusText, { color: st.text }]}>{st.label}</Text>
                </View>

                <TouchableOpacity
                  style={styles.detailLink}
                  onPress={() => navigation.navigate('ReservationDetail', { id: item.id, reservation: item })}
                >
                  <Text style={styles.detailLinkText}>Ver Pase Digital (QR)</Text>
                  <Ionicons name="qr-code-outline" size={15} color={colors.primary} />
                </TouchableOpacity>
              </Card>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  eyebrow: {
    color: colors.primary,
    fontFamily: typography.fontFamily.bold,
    fontSize: typography.fontSize.xs,
    letterSpacing: 1,
  },
  title: {
    marginTop: 4,
    color: colors.brownDark,
    fontFamily: typography.fontFamily.extraBold,
    fontSize: 24,
  },
  countBadge: {
    minWidth: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.peach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { color: colors.primary, fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.md },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  card: { padding: spacing.md, gap: spacing.sm },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.peach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeName: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.md, color: colors.brownDark },
  code: { fontFamily: typography.fontFamily.semiBold, fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: 4 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontFamily: typography.fontFamily.semiBold, fontSize: 12, color: colors.brownDark },
  notes: { fontFamily: typography.fontFamily.regular, fontSize: 12, color: colors.textSecondary, fontStyle: 'italic' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  statusText: { fontFamily: typography.fontFamily.bold, fontSize: 11 },
  detailLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 3, marginTop: 4 },
  detailLinkText: { fontFamily: typography.fontFamily.semiBold, fontSize: 12, color: colors.primary },
});
