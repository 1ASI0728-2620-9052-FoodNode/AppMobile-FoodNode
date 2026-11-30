import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../../shared/interfaces/theme/colors.js';
import { spacing } from '../../../shared/interfaces/theme/spacing.js';
import { typography } from '../../../shared/interfaces/theme/typography.js';
import { useDependencies } from '../../../app/providers/DependencyProvider.jsx';
import { EmptyState } from '../../../shared/interfaces/ui/EmptyState.jsx';

function formatConvDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ConversationsScreen() {
  const navigation = useNavigation();
  const container = useDependencies();
  const [conversations, setConversations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const repo = container.messaging?.getConversationHandler?._repo;
      if (repo?.getMyConversations) {
        const list = await repo.getMyConversations();
        const sorted = [...list].sort((a, b) =>
          String(b.lastMessageAt ?? b.startedAt ?? '').localeCompare(
            String(a.lastMessageAt ?? a.startedAt ?? ''),
          ),
        );
        setConversations(sorted);
      } else {
        const single = await container.messaging?.getConversationHandler?.execute();
        setConversations(single ? [single] : []);
      }
    } catch {
      setConversations([]);
    } finally {
      setIsLoading(false);
    }
  }, [container]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Text style={styles.title}>Mensajes</Text>
        <TouchableOpacity
          style={styles.newBtn}
          onPress={() => navigation.navigate('LiaChat', { isNew: true })}
        >
          <Ionicons name="chatbubble-outline" size={15} color={colors.surface} />
          <Text style={styles.newBtnText}>Nueva</Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : conversations.length === 0 ? (
        <EmptyState
          icon="chatbubbles-outline"
          title="Sin conversaciones aún"
          subtitle="Pregúntale a Lía por un huarique o antojo cerca de ti."
          action={{ label: 'Chatear con Lía', onPress: () => navigation.navigate('LiaChat', { isNew: true }) }}
        />
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => navigation.navigate('LiaChat', { conversationId: item.id })}
            >
              <View style={styles.iconWrap}>
                <Ionicons name="chatbubble-outline" size={20} color={colors.primary} />
              </View>
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>Conversación con Lía</Text>
                <Text style={styles.cardDate}>
                  {formatConvDate(item.lastMessageAt ?? item.startedAt)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        />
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
  title: {
    fontFamily: typography.fontFamily.extraBold,
    fontSize: 24,
    color: colors.brownDark,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: 20,
  },
  newBtnText: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 13,
    color: colors.surface,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: spacing.borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.peach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1 },
  cardTitle: {
    fontFamily: typography.fontFamily.bold,
    fontSize: typography.fontSize.sm,
    color: colors.brownDark,
  },
  cardDate: {
    fontFamily: typography.fontFamily.regular,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
