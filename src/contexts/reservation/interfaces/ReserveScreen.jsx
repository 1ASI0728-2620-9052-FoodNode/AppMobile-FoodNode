import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../../shared/interfaces/theme/colors.js';
import { spacing } from '../../../shared/interfaces/theme/spacing.js';
import { typography } from '../../../shared/interfaces/theme/typography.js';
import { Button } from '../../../shared/interfaces/ui/Button.jsx';
import { Card } from '../../../shared/interfaces/ui/Card.jsx';
import { useDemoData } from '../../../app/providers/DemoDataProvider.jsx';
import { useAuthContext } from '../../iam/interfaces/AuthProvider.jsx';

function todayIso() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function nowTime() {
  const d = new Date(Date.now() + 30 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ReserveScreen() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const { addReservation } = useDemoData();
  const { user } = useAuthContext();

  const huariqueId = params?.huariqueId ?? null;
  const huariqueName = params?.huariqueName ?? 'Huarique seleccionado';
  const dishes = Array.isArray(params?.dishes) ? params.dishes.filter((d) => d.available !== false) : [];
  const location = params?.location ?? null;
  const fromLia = Boolean(params?.fromLia);

  const [date, setDate] = useState(params?.suggestedDate || todayIso());
  const [time, setTime] = useState(params?.suggestedTime || nowTime());
  const [partySize, setPartySize] = useState(Number(params?.suggestedPartySize || 2));
  const [dishOfInterest, setDishOfInterest] = useState('');
  const [notes, setNotes] = useState(fromLia ? 'Reserva solicitada desde Lía.' : '');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (submitting) return;
    const cleanDate = date.trim();
    const cleanTime = time.trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      Alert.alert('Fecha inválida', 'Usa el formato AAAA-MM-DD (ej. 2026-11-28).');
      return;
    }
    if (!/^\d{1,2}:\d{2}$/.test(cleanTime)) {
      Alert.alert('Hora inválida', 'Usa el formato HH:MM (ej. 20:15).');
      return;
    }
    if (!Number.isFinite(partySize) || partySize < 1 || partySize > 20) {
      Alert.alert('Personas inválidas', 'Ingresa entre 1 y 20 personas.');
      return;
    }

    const fullNotes = [
      dishOfInterest ? `Plato de interés: ${dishOfInterest}.` : '',
      notes.trim(),
    ]
      .filter(Boolean)
      .join(' ');

    setSubmitting(true);
    try {
      const created = await addReservation({
        huariqueId,
        huariqueName,
        location,
        dinerName: user?.name || user?.username || 'Explorador Foodly',
        date: cleanDate,
        time: cleanTime.padStart(5, '0'),
        party: partySize,
        partySize,
        notes: fullNotes,
        occasion: fromLia ? 'Reserva con Lía' : 'Reserva directa',
        fromLia,
        status: 'pending',
      });

      navigation.replace('ReservationDetail', { id: created.id, reservation: created });
    } catch (err) {
      Alert.alert(
        'No se pudo reservar',
        err?.response?.data?.message || err?.message || 'Inténtalo de nuevo.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={colors.brownDark} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Reservar Mesa</Text>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card style={styles.placeCard}>
            <View style={styles.placeIcon}>
              <Ionicons name="restaurant" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.placeEyebrow}>{fromLia ? 'RESERVA CON LÍA' : 'HUARIQUE'}</Text>
              <Text style={styles.placeName}>{huariqueName}</Text>
            </View>
          </Card>

          <Card style={styles.formCard}>
            <Text style={styles.label}>Fecha (AAAA-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={date}
              onChangeText={setDate}
              placeholder="2026-11-28"
              placeholderTextColor={colors.textSecondary}
            />

            <Text style={styles.label}>Hora (HH:MM)</Text>
            <TextInput
              style={styles.input}
              value={time}
              onChangeText={setTime}
              placeholder="20:15"
              placeholderTextColor={colors.textSecondary}
            />

            <Text style={styles.label}>Personas</Text>
            <View style={styles.stepper}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setPartySize((n) => Math.max(1, n - 1))}
              >
                <Ionicons name="remove" size={18} color={colors.primary} />
              </TouchableOpacity>
              <Text style={styles.stepValue}>{partySize} {partySize === 1 ? 'persona' : 'personas'}</Text>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setPartySize((n) => Math.min(20, n + 1))}
              >
                <Ionicons name="add" size={18} color={colors.primary} />
              </TouchableOpacity>
            </View>

            {dishes.length > 0 ? (
              <>
                <Text style={styles.label}>Plato de interés (opcional)</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dishChips}>
                  {dishes.map((d) => {
                    const selected = dishOfInterest === d.name;
                    return (
                      <TouchableOpacity
                        key={d.id || d.name}
                        style={[styles.dishChip, selected && styles.dishChipSelected]}
                        onPress={() => setDishOfInterest(selected ? '' : d.name)}
                      >
                        <Text style={[styles.dishChipText, selected && styles.dishChipTextSelected]}>
                          {d.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </>
            ) : null}

            <Text style={styles.label}>Notas adicionales (opcional)</Text>
            <TextInput
              style={[styles.input, styles.notesInput]}
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="Ej. Mesa en terraza, celebración..."
              placeholderTextColor={colors.textSecondary}
            />
          </Card>

          <Button
            title="Confirmar solicitud de reserva"
            onPress={submit}
            loading={submitting}
            icon={<Ionicons name="checkmark-circle-outline" size={20} color={colors.surface} />}
          />
        </ScrollView>
      </KeyboardAvoidingView>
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
  headerTitle: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.lg, color: colors.brownDark },
  content: { padding: spacing.lg, gap: spacing.md },
  placeCard: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm },
  placeIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.peach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeEyebrow: { fontFamily: typography.fontFamily.bold, fontSize: 10, color: colors.primary, letterSpacing: 0.6 },
  placeName: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.md, color: colors.brownDark, marginTop: 2 },
  formCard: { padding: spacing.md, gap: spacing.sm },
  label: { fontFamily: typography.fontFamily.semiBold, fontSize: 12, color: colors.brownDark, marginTop: 4 },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: spacing.borderRadius.md,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontFamily: typography.fontFamily.regular,
    fontSize: typography.fontSize.sm,
    color: colors.brownDark,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: spacing.borderRadius.md,
    backgroundColor: colors.background,
    padding: 6,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.peach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.sm, color: colors.brownDark },
  dishChips: { gap: spacing.xs, paddingVertical: 4 },
  dishChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: colors.peach,
  },
  dishChipSelected: { backgroundColor: colors.primary },
  dishChipText: { fontFamily: typography.fontFamily.semiBold, fontSize: 11, color: colors.primary },
  dishChipTextSelected: { color: colors.surface },
  notesInput: { minHeight: 80, textAlignVertical: 'top' },
});
