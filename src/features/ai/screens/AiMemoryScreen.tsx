import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import {
  refreshAiMemory,
  removeAiMemoryEntry,
  saveAiMemoryEntry,
  useAiMemory,
} from '@/services/ai/aiMemoryStore';
import type { AiMemoryEntry } from '@/services/ai/memoryApi';

export const AiMemoryScreen = memo(function AiMemoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { entries, isLoading, hasLoaded, errorMessage: storeError } = useAiMemory();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const errorMessage = actionError ?? storeError;

  const loadMemory = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    }

    setActionError(null);

    try {
      await refreshAiMemory({ force: refresh });
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadMemory(false);
  }, [loadMemory]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/profile');
    }
  }, [router]);

  const handleSaveMemory = useCallback(async () => {
    const trimmedKey = newKey.trim();
    const trimmedValue = newValue.trim();

    if (!trimmedKey || !trimmedValue) {
      setActionError('Enter both a memory label and value.');

      return;
    }

    setIsSaving(true);
    setActionError(null);

    try {
      await saveAiMemoryEntry(trimmedKey, trimmedValue);
      setNewKey('');
      setNewValue('');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not save memory.',
      );
    } finally {
      setIsSaving(false);
    }
  }, [newKey, newValue]);

  const handleDeleteEntry = useCallback((entry: AiMemoryEntry) => {
    Alert.alert(
      'Delete Memory',
      `Remove "${entry.key}" from Otaku AI memory?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await removeAiMemoryEntry(entry.key);
              } catch (err) {
                setActionError(
                  err instanceof Error ? err.message : 'Could not delete memory.',
                );
              }
            })();
          },
        },
      ],
    );
  }, []);

  const handleClearAll = useCallback(() => {
    if (entries.length === 0) return;

    Alert.alert(
      'Clear All AI Memory',
      'This removes every saved preference and note from Otaku AI across your chats.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await removeAiMemoryEntry();
              } catch (err) {
                setActionError(
                  err instanceof Error ? err.message : 'Could not clear memory.',
                );
              }
            })();
          },
        },
      ],
    );
  }, [entries.length]);

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top + 10 }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          onPress={handleBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </Pressable>

        <View style={styles.headerCenter}>
          <AppText style={styles.headerTitle}>AI Memory</AppText>
          <AppText style={styles.headerSubtitle}>
            Saved facts Otaku remembers across chats
          </AppText>
        </View>

        {entries.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear all memory"
            hitSlop={8}
            onPress={handleClearAll}
            style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}
          >
            <AppText style={styles.clearButtonText}>Clear</AppText>
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 28, 40) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              void loadMemory(true);
            }}
            tintColor="#FFFFFF"
          />
        }
      >
        <AppSquircle
          borderRadius={24}
          borderSmoothing={1}
          backgroundColor="#232326"
          borderWidth={StyleSheet.hairlineWidth}
          borderColor="rgba(255, 255, 255, 0.09)"
          style={styles.composerCard}
        >
          <AppText style={styles.sectionTitle}>Add Memory</AppText>
          <AppText style={styles.sectionHint}>
            Tip: You can also type /memory in chat to save or recall notes anytime.
          </AppText>

          <TextInput
            style={styles.input}
            value={newKey}
            onChangeText={setNewKey}
            placeholder="Label (e.g. risk_profile, favorite_dex)"
            placeholderTextColor="rgba(255, 255, 255, 0.35)"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={64}
            selectionColor={palette.brandRed}
          />

          <TextInput
            style={[styles.input, styles.valueInput]}
            value={newValue}
            onChangeText={setNewValue}
            placeholder="What should Otaku remember?"
            placeholderTextColor="rgba(255, 255, 255, 0.35)"
            multiline
            maxLength={400}
            selectionColor={palette.brandRed}
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save memory"
            disabled={isSaving || !newKey.trim() || !newValue.trim()}
            onPress={() => {
              void handleSaveMemory();
            }}
            style={({ pressed }) => [
              styles.saveButton,
              (!newKey.trim() || !newValue.trim() || isSaving) && styles.saveButtonDisabled,
              pressed && styles.pressed,
            ]}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <AppText style={styles.saveButtonText}>Save to Memory</AppText>
            )}
          </Pressable>
        </AppSquircle>

        {errorMessage ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={16} color="#FF6B6E" />
            <AppText style={styles.errorText}>{errorMessage}</AppText>
          </View>
        ) : null}

        <View style={styles.listHeader}>
          <AppText style={styles.listTitle}>
            Saved Memories ({entries.length})
          </AppText>
        </View>

        {isLoading && !hasLoaded ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="small" color="#FFFFFF" />
          </View>
        ) : entries.length === 0 ? (
          <AppSquircle
            borderRadius={20}
            borderSmoothing={1}
            backgroundColor="#232326"
            borderWidth={1}
            borderColor="rgba(255, 255, 255, 0.06)"
            style={styles.emptyCard}
          >
            <Ionicons
              name="sparkles-outline"
              size={28}
              color="rgba(255, 255, 255, 0.4)"
            />
            <AppText style={styles.emptyTitle}>No memories saved yet</AppText>
            <AppText style={styles.emptySubtitle}>
              Add trading rules, risk preferences, or use /memory in chat so Otaku tailors every response to you.
            </AppText>
          </AppSquircle>
        ) : (
          <View style={styles.entriesList}>
            {entries.map((entry, index) => (
              <Animated.View
                key={entry.key}
                entering={FadeInDown.delay(Math.min(index, 6) * 45).duration(170)}
              >
                <AppSquircle
                  borderRadius={22}
                  borderSmoothing={1}
                  backgroundColor="#232326"
                  borderWidth={StyleSheet.hairlineWidth}
                  borderColor="rgba(255, 255, 255, 0.08)"
                  style={styles.entryCard}
                >
                  <View style={styles.entryCopy}>
                    <AppText style={styles.entryKey}>{entry.key}</AppText>
                    <AppText style={styles.entryValue}>{entry.value}</AppText>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${entry.key}`}
                    hitSlop={8}
                    onPress={() => handleDeleteEntry(entry)}
                    style={({ pressed }) => [styles.deleteIconBtn, pressed && styles.pressed]}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={18}
                      color="rgba(255, 107, 110, 0.85)"
                    />
                  </Pressable>
                </AppSquircle>
              </Animated.View>
            ))}
          </View>
        )}
      </ScrollView>
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#252525',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 19,
    lineHeight: 23,
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.5)',
    marginTop: 1,
  },
  clearButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 66, 69, 0.14)',
  },
  clearButtonText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13,
    color: '#FF6B6E',
  },
  headerSpacer: {
    width: 40,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 14,
  },
  composerCard: {
    padding: 14,
    gap: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 6,
  },
  sectionTitle: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  sectionHint: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 17,
    color: 'rgba(255, 255, 255, 0.48)',
  },
  input: {
    backgroundColor: '#18181A',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 14,
  },
  valueInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  saveButton: {
    height: 44,
    borderRadius: 10,
    backgroundColor: '#FF4245',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  saveButtonDisabled: {
    opacity: 0.45,
  },
  saveButtonText: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 66, 69, 0.12)',
  },
  errorText: {
    flex: 1,
    fontFamily: Fonts.displayRegular,
    fontSize: 13,
    color: '#FF6B6E',
  },
  listHeader: {
    marginTop: 4,
  },
  listTitle: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.55)',
    letterSpacing: 0.2,
  },
  centerBox: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyCard: {
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    color: '#FFFFFF',
  },
  emptySubtitle: {
    fontFamily: Fonts.displayRegular,
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.48)',
    textAlign: 'center',
  },
  entriesList: {
    gap: 10,
  },
  entryCard: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  entryCopy: {
    flex: 1,
    gap: 4,
  },
  entryKey: {
    fontFamily: Fonts.displaySemibold,
    fontSize: 13,
    color: '#FF6B6E',
  },
  entryValue: {
    fontFamily: Fonts.displayRegular,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  deleteIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 66, 69, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
