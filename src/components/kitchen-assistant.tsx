import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { ScrollViewInstance } from 'react-native';

import { Card, Pill, SwanLogo } from '@/components/app-ui';
import { GuidePreview, type GuideRef } from '@/components/kitchen-guides';
import { displayFont, font, palette, radius } from '@/constants/design';
import type { RecipeGuide } from '@/lib/recipe-guides';
import type { Recipe } from '@/lib/wellness-engine';
import { answerKitchenQuestion } from '@/lib/kitchen-assistant';

type ChatMessage = { id: string; role: 'user' | 'assistant'; text: string; guide?: GuideRef };

export function KitchenAssistant({ recipe, guide, focus = false }: { recipe: Recipe; guide: RecipeGuide; focus?: boolean }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Namaste! I’m Ask SWANIRMIT. I can help with ${recipe.title} — its ingredients, amounts, preparation steps and any cooking words you are unsure about. I don’t give medical advice.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [chips, setChips] = useState<string[]>(guide.suggestedQuestions);
  const chatRef = useRef<ScrollViewInstance>(null);
  const nextId = useRef(0);

  const send = (raw: string) => {
    const question = raw.trim();
    if (!question) return;
    nextId.current += 1;
    const reply = answerKitchenQuestion(question, recipe, guide);
    setMessages((current) => [
      ...current,
      { id: `u${nextId.current}`, role: 'user', text: question },
      { id: `a${nextId.current}`, role: 'assistant', text: reply.text, ...(reply.guide ? { guide: reply.guide } : {}) },
    ]);
    setChips(reply.chips);
    setInput('');
  };

  return (
    <Card style={[styles.card, focus && styles.cardFocus]}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <SwanLogo size={38} />
        </View>
        <View style={styles.headerCopy}>
          <Text style={styles.title}>Ask SWANIRMIT</Text>
          <Text style={styles.subtitle}>Friendly kitchen guidance about this preparation · no medical advice</Text>
        </View>
      </View>
      {focus ? <Text style={styles.focusNote}>You came here with a question — type it below and I’ll answer from this preparation’s guide.</Text> : null}

      <ScrollView
        ref={chatRef}
        style={styles.chat}
        contentContainerStyle={styles.chatContent}
        onContentSizeChange={() => chatRef.current?.scrollToEnd({ animated: true })}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
      >
        {messages.map((message) => (
          <View key={message.id} style={[styles.message, message.role === 'user' ? styles.messageUser : styles.messageAssistant]}>
            <View style={[styles.bubble, message.role === 'user' ? styles.userBubble : styles.assistantBubble]}>
              <Text style={[styles.messageText, message.role === 'user' && styles.userText]}>{message.text}</Text>
            </View>
            {message.guide ? <GuidePreview guide={message.guide} /> : null}
          </View>
        ))}
      </ScrollView>

      {chips.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
          {chips.map((chip) => (
            <Pill key={chip} label={chip} muted onPress={() => send(chip)} />
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.inputRow}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask about this preparation…"
          placeholderTextColor={palette.textSoft}
          style={styles.input}
          accessibilityLabel="Your question for Ask SWANIRMIT"
          returnKeyType="send"
          onSubmitEditing={() => send(input)}
          blurOnSubmit={false}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send question"
          disabled={!input.trim()}
          onPress={() => send(input)}
          style={({ pressed }) => [styles.send, !input.trim() && styles.sendDisabled, pressed && input.trim() && styles.pressed]}
        >
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
      <Text style={styles.footnote}>Answers come from a small, hand-written guide stored in the app. If a question is not covered, Ask SWANIRMIT says so instead of guessing.</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 13 },
  cardFocus: { borderColor: palette.leaf, borderWidth: 1.5 },
  focusNote: { color: palette.forest, fontFamily: font, fontSize: 12.5, lineHeight: 18, backgroundColor: palette.leafSoft, padding: 10, borderRadius: radius.small },
  header: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  avatar: { width: 42, height: 42, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cream },
  headerCopy: { flex: 1, gap: 2 },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 17, fontWeight: '700' },
  subtitle: { color: palette.textMuted, fontFamily: font, fontSize: 11, lineHeight: 15 },
  chat: { maxHeight: 280, minHeight: 110, borderRadius: radius.medium, backgroundColor: '#FBFCF8', borderWidth: 1, borderColor: palette.line },
  chatContent: { padding: 12, gap: 9 },
  bubble: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16 },
  message: { maxWidth: '92%', gap: 6 },
  messageUser: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  messageAssistant: { alignSelf: 'flex-start' },
  userBubble: { backgroundColor: palette.forest, borderBottomRightRadius: 5 },
  assistantBubble: { backgroundColor: palette.surfaceMuted, borderBottomLeftRadius: 5 },
  messageText: { color: palette.text, fontFamily: font, fontSize: 13.5, lineHeight: 20 },
  userText: { color: '#fff' },
  chips: { gap: 8, paddingRight: 4 },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: { flex: 1, minHeight: 48, borderWidth: 1, borderColor: palette.line, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 10, color: palette.text, fontFamily: font, fontSize: 14, backgroundColor: '#FCFCFA' },
  send: { minHeight: 48, paddingHorizontal: 18, borderRadius: 14, backgroundColor: palette.forest, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.4 },
  sendText: { color: '#fff', fontFamily: font, fontSize: 14, fontWeight: '800' },
  pressed: { opacity: 0.75 },
  footnote: { color: palette.textMuted, fontFamily: font, fontSize: 11, lineHeight: 16, fontStyle: 'italic' },
});
