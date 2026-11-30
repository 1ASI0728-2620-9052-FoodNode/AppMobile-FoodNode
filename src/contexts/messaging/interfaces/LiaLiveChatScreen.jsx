import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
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
import { DEMO_HUARIQUES } from '../../../shared/demo/demoHuariques.js';
import { useDemoData } from '../../../app/providers/DemoDataProvider.jsx';
import { MessageBubble } from './MessageBubble.jsx';
import { useLia } from './useLia.js';

const MAX_LENGTH = 1000;

/**
 * Chat con Lía conectado a messaging-service (se usa cuando MOCK_MESSAGING=false).
 * La versión con guion para el modo demo es LiaDemoChatScreen.
 */
export function LiaLiveChatScreen() {
  const navigation = useNavigation();
  const { params } = useRoute();
  const { placesById } = useDemoData();
  const {
    messages,
    sendMessage,
    startReservationChat,
    startNewConversation,
    isTyping,
    isLoading,
    error,
    hasLocation,
    nearbyPlaces,
  } = useLia({
    conversationId: params?.conversationId ?? null,
    isNew: Boolean(params?.isNew),
  });
  const [input, setInput] = useState('');
  const [androidKeyboardHeight, setAndroidKeyboardHeight] = useState(0);
  const scrollRef = useRef(null);
  const autoStartedRef = useRef(false);

  // WhatsApp-style keyboard avoidance on Android (handles edge-to-edge & Expo Go reliably)
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      setAndroidKeyboardHeight(e.endCoordinates?.height ?? 0);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setAndroidKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Si llegamos desde "Reservar" en el detalle de un huarique, Lía arranca la reserva.
  useEffect(() => {
    if (isLoading || autoStartedRef.current || !params?.restaurantId) return;
    const place =
      placesById.get(params.restaurantId) ??
      DEMO_HUARIQUES.find((item) => item.id === params.restaurantId);
    if (!place) return;
    autoStartedRef.current = true;
    startReservationChat(place.name);
  }, [isLoading, params?.restaurantId, placesById, startReservationChat]);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages, isTyping]);

  const send = () => {
    const trimmed = input.trim();
    if (!trimmed || isTyping) return;
    setInput('');
    sendMessage(trimmed);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={[styles.keyboard, androidKeyboardHeight > 0 && { paddingBottom: androidKeyboardHeight }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={21} color={colors.brownDark} />
          </TouchableOpacity>
          <View style={styles.avatar}>
            <Ionicons name="chatbubble-outline" size={19} color={colors.primary} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={styles.headerTitle}>Lía</Text>
            <Text style={styles.headerStatus}>
              Tu asistente gastronómica{hasLocation ? ' · usando tu ubicación' : ''}
            </Text>
          </View>
          <TouchableOpacity style={styles.newChatBtn} onPress={startNewConversation}>
            <Ionicons name="chatbubble-outline" size={14} color={colors.surface} />
            <Text style={styles.newChatText}>Nueva</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.messageList}
          contentContainerStyle={styles.messageContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {isLoading ? <Text style={styles.hint}>Cargando tu conversación…</Text> : null}
          {!isLoading && messages.length === 0 ? (
            <Text style={styles.hint}>
              ¡Hola! Soy Lía, tu asistente gastronómica. Cuéntame qué se te antoja hoy y busco huariques cerca de ti.
            </Text>
          ) : null}
          {messages.map((message) => (
            <MessageBubble key={message.id} message={message} nearbyPlaces={nearbyPlaces} />
          ))}
          {isTyping ? (
            <View style={styles.typing}><Text style={styles.typingText}>Lía está pensando…</Text></View>
          ) : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>

        <View style={styles.composer}>
          <TextInput
            style={styles.input}
            placeholder="Escribe tu mensaje..."
            placeholderTextColor={colors.textSecondary}
            value={input}
            onChangeText={setInput}
            maxLength={MAX_LENGTH}
            multiline
            editable={!isLoading}
          />
          <View style={styles.composerFooter}>
            <Text style={styles.counter}>{input.length}/{MAX_LENGTH}</Text>
            <TouchableOpacity
              style={[styles.sendButton, (!input.trim() || isTyping || isLoading) && styles.sendButtonDisabled]}
              onPress={send}
              disabled={!input.trim() || isTyping || isLoading}
              accessibilityLabel="Enviar mensaje"
            >
              <Ionicons name="send" size={15} color={colors.surface} />
              <Text style={styles.sendButtonText}>Enviar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  keyboard: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: { width: 32, height: 40, alignItems: 'flex-start', justifyContent: 'center' },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.peach,
  },
  headerCopy: { flex: 1, marginLeft: spacing.sm, marginRight: spacing.xs },
  headerTitle: { color: colors.brownDark, fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize.md },
  headerStatus: { marginTop: 1, color: colors.textSecondary, fontFamily: typography.fontFamily.regular, fontSize: 11 },
  newChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primary,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  newChatText: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 12,
    color: colors.surface,
  },
  messageList: { flex: 1 },
  messageContent: { paddingVertical: spacing.md },
  hint: {
    margin: spacing.md,
    padding: spacing.md,
    borderRadius: spacing.borderRadius.lg,
    backgroundColor: colors.surface,
    color: colors.textSecondary,
    fontFamily: typography.fontFamily.regular,
    fontSize: typography.fontSize.sm,
    lineHeight: 20,
  },
  typing: {
    alignSelf: 'flex-start',
    marginLeft: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.sm,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typingText: { color: colors.textSecondary, fontFamily: typography.fontFamily.regular, fontSize: 11 },
  error: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    color: colors.danger,
    fontFamily: typography.fontFamily.semiBold,
    fontSize: typography.fontSize.xs,
  },
  composer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    minHeight: 48,
    maxHeight: 110,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: spacing.borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    color: colors.brownDark,
    fontFamily: typography.fontFamily.regular,
    fontSize: typography.fontSize.sm,
    textAlignVertical: 'top',
  },
  composerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  counter: {
    fontFamily: typography.fontFamily.regular,
    fontSize: 11,
    color: colors.textSecondary,
  },
  sendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: colors.primary,
  },
  sendButtonDisabled: { opacity: 0.45 },
  sendButtonText: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 13,
    color: colors.surface,
  },
});
