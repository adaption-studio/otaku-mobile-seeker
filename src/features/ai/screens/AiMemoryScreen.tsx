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
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import {
  refreshAiMemory,
  removeAiMemoryEntry,
  useAiMemory,
} from '@/services/ai/aiMemoryStore';
import type { AiMemoryEntry } from '@/services/ai/memoryApi';
import { useNotification } from '@/shared/providers/NotificationProvider';

export const AiMemoryScreen = memo(function AiMemoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showError, showSuccess } = useNotification();

  const { entries, isLoading, hasLoaded, errorMessage: storeError } = useAiMemory();
  const [isRefreshing, setIsRefreshing] = useState(false);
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
                showSuccess('Memory deleted', `Removed "${entry.key}".`);
              } catch (err) {
                const msg = err instanceof Error ? err.message : 'Could not delete memory.';

                setActionError(msg);
                showError('Delete failed', msg);
              }
            })();
          },
        },
      ],
    );
  }, [showError, showSuccess]);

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
                showSuccess('Memory cleared', 'All saved Otaku AI memories were removed.');
              } catch (err) {
                const msg = err instanceof Error ? err.message : 'Could not clear memory.';

                setActionError(msg);
                showError('Clear failed', msg);
              }
            })();
          },
        },
      ],
    );
  }, [entries.length, showError, showSuccess]);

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
        {errorMessage ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={16} color="#FF6B6E" />
            <AppText style={styles.errorText}>{errorMessage}</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading memory"
              onPress={() => {
                void loadMemory(true);
              }}
              style={({ pressed }) => [styles.retryPill, pressed && styles.pressed]}
            >
              <AppText style={styles.retryPillText}>Retry</AppText>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.hero}>
          <AppText style={styles.heroSubtitle}>
            Rules, trading preferences, and notes Otaku AI remembers across your chats.
          </AppText>
        </View>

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
            borderRadius={22}
            borderSmoothing={1}
            backgroundColor="#202020"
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
              Use /memory in chat to save trading rules and preferences for Otaku AI.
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
                  backgroundColor="#202020"
                  borderWidth={1}
                  borderColor="rgba(255, 255, 255, 0.06)"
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
    width: 44,
    height: 44,
    borderRadius: 22,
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
  clearButton: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 66, 69, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearButtonText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13.5,
    color: '#FF6B6E',
  },
  headerSpacer: {
    width: 44,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 12,
  },
  hero: {
    paddingHorizontal: 4,
    marginTop: 2,
  },
  heroSubtitle: {
    fontFamily: Fonts.displayRegular,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.52)',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 66, 69, 0.12)',
  },
  errorText: {
    flex: 1,
    fontFamily: Fonts.displayRegular,
    fontSize: 13,
    color: '#FF6B6E',
  },
  retryPill: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryPillText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  listHeader: {
    marginTop: 4,
    paddingHorizontal: 4,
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
  // Concentric geometry: outer card 22 = inner deleteIconBtn 12 + padding 10
  entryCard: {
    padding: 10,
    paddingLeft: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  entryCopy: {
    flex: 1,
    paddingVertical: 4,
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
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 66, 69, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
