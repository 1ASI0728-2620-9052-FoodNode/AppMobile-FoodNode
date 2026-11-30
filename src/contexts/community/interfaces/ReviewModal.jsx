import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../../shared/interfaces/theme/colors.js';
import { spacing } from '../../../shared/interfaces/theme/spacing.js';
import { typography } from '../../../shared/interfaces/theme/typography.js';
import { Button } from '../../../shared/interfaces/ui/Button.jsx';

export function ReviewModal({ visible, huariqueName, isLoading, onClose, onSubmit }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [localError, setLocalError] = useState(null);

  const handleClose = () => {
    setLocalError(null);
    onClose();
  };

  const handleSubmit = async () => {
    const trimmed = comment.trim();
    if (trimmed.length < 20) {
      setLocalError('Cuéntanos un poco más (mínimo 20 caracteres).');
      return;
    }
    setLocalError(null);
    try {
      await onSubmit({ rating, comment: trimmed });
      setComment('');
      setRating(5);
    } catch (err) {
      setLocalError(err?.message || 'No se pudo publicar tu reseña.');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Reseña para {huariqueName || 'Huarique'}</Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={colors.brownDark} />
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Calificación</Text>
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity key={star} onPress={() => setRating(star)} style={styles.starBtn}>
                <Ionicons
                  name={star <= rating ? 'star' : 'star-outline'}
                  size={30}
                  color={star <= rating ? '#F5A623' : colors.border}
                />
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Tu experiencia</Text>
          <TextInput
            style={styles.input}
            placeholder="¿Qué te pareció la comida y la atención? (mín. 20 caracteres)"
            placeholderTextColor={colors.textSecondary}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            value={comment}
            onChangeText={setComment}
          />

          {localError ? <Text style={styles.errorText}>{localError}</Text> : null}

          <View style={styles.actions}>
            <Button
              title={isLoading ? 'Publicando...' : 'Publicar reseña'}
              disabled={isLoading}
              onPress={handleSubmit}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: spacing.borderRadius.lg,
    borderTopRightRadius: spacing.borderRadius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  title: {
    flex: 1,
    fontFamily: typography.fontFamily.extraBold,
    fontSize: typography.fontSize.lg,
    color: colors.brownDark,
  },
  closeBtn: { padding: 4 },
  label: {
    fontFamily: typography.fontFamily.bold,
    fontSize: typography.fontSize.sm,
    color: colors.brownDark,
    marginTop: spacing.xs,
  },
  starsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  starBtn: { padding: 2 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: spacing.borderRadius.md,
    padding: spacing.md,
    minHeight: 100,
    fontFamily: typography.fontFamily.regular,
    fontSize: typography.fontSize.sm,
    color: colors.brownDark,
    backgroundColor: colors.background,
  },
  errorText: {
    fontFamily: typography.fontFamily.semiBold,
    fontSize: 12,
    color: colors.danger,
  },
  actions: {
    marginTop: spacing.sm,
  },
});
