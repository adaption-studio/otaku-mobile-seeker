import { Ionicons } from '@expo/vector-icons';
import { memo, useMemo, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { ConnectedPlugin } from '@/services/plugins/pluginApi';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export type SlashCommandPick =
  | { readonly type: 'insert_text'; readonly text: string }
  | { readonly type: 'select_plugin'; readonly plugin: ConnectedPlugin }
  | { readonly type: 'open_connectors' }
  | { readonly type: 'open_memory' };

interface SlashOptionItem {
  readonly id: string;
  readonly command: string;
  readonly subtitle: string;
  readonly icon: IoniconName;
  readonly iconColor: string;
  readonly badgeBg: string;
  readonly pick: SlashCommandPick;
}

interface ChatSlashCommandMenuProps {
  query: string;
  connectedPlugins: readonly ConnectedPlugin[];
  onPick: (pick: SlashCommandPick) => void;
  onClose: () => void;
}

export const ChatSlashCommandMenu = memo(function ChatSlashCommandMenu({
  query,
  connectedPlugins,
  onPick,
  onClose,
}: ChatSlashCommandMenuProps) {
  const normalized = query.trim().toLowerCase();

  const options = useMemo<readonly SlashOptionItem[]>(() => {
    if (!normalized.startsWith('/')) {
      return [];
    }

    const items: SlashOptionItem[] = [];
    const activePlugins = connectedPlugins.filter((plugin) => plugin.enabled);

    const wantsPlugin =
      normalized === '/' ||
      normalized.startsWith('/p') ||
      normalized.startsWith('/plugin');

    const wantsMemory =
      normalized === '/' ||
      normalized.startsWith('/m') ||
      normalized.startsWith('/mem');

    if (wantsPlugin) {
      if (activePlugins.length > 0) {
        const pluginSearch = normalized.startsWith('/plugin ')
          ? normalized.slice('/plugin '.length).trim()
          : '';

        for (const plugin of activePlugins) {
          if (
            pluginSearch &&
            !plugin.slug.toLowerCase().includes(pluginSearch) &&
            !plugin.displayName.toLowerCase().includes(pluginSearch)
          ) {
            continue;
          }

          items.push({
            id: `plugin:${plugin.id}`,
            command: `/plugin ${plugin.slug}`,
            subtitle: `Use ${plugin.displayName} (${plugin.tools.length} tools)`,
            icon: 'extension-puzzle-outline',
            iconColor: '#3DD68C',
            badgeBg: 'rgba(61, 214, 140, 0.14)',
            pick: { type: 'select_plugin', plugin },
          });
        }
      }

      items.push({
        id: 'plugin:manage',
        command: '/plugin',
        subtitle:
          activePlugins.length > 0
            ? 'Manage or connect more plugins'
            : 'No plugins connected yet — open Connectors',
        icon: 'add-circle-outline',
        iconColor: '#F59E0B',
        badgeBg: 'rgba(245, 158, 11, 0.14)',
        pick: { type: 'open_connectors' },
      });
    }

    if (wantsMemory) {
      items.push({
        id: 'memory:save',
        command: '/memory save',
        subtitle: 'Save a preference, rule, or note to AI memory',
        icon: 'bookmark-outline',
        iconColor: '#FF6B6E',
        badgeBg: 'rgba(255, 66, 69, 0.14)',
        pick: { type: 'insert_text', text: '/memory save ' },
      });

      items.push({
        id: 'memory:recall',
        command: '/memory',
        subtitle: 'Ask or interact with what Otaku remembers',
        icon: 'sparkles-outline',
        iconColor: '#38BDF8',
        badgeBg: 'rgba(56, 189, 248, 0.14)',
        pick: { type: 'insert_text', text: '/memory ' },
      });

      items.push({
        id: 'memory:manage',
        command: '/memory manage',
        subtitle: 'Open AI Memory settings to view or clear',
        icon: 'settings-outline',
        iconColor: '#C084FC',
        badgeBg: 'rgba(192, 132, 252, 0.14)',
        pick: { type: 'open_memory' },
      });
    }

    return items;
  }, [connectedPlugins, normalized]);

  if (options.length === 0) {
    return null;
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss slash commands"
        onPress={onClose}
        style={styles.dismissBackdrop}
      />

      <Animated.View
        entering={FadeInDown.duration(140)}
        exiting={FadeOutDown.duration(100)}
        style={styles.popover}
      >
        <View style={styles.headerRow}>
          <AppText style={styles.headerLabel}>Commands</AppText>
        </View>

        <ScrollView
          style={styles.list}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {options.map((option, index) => (
            <Animated.View
              key={option.id}
              entering={FadeInDown.delay(Math.min(index, 6) * 36).duration(160)}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${option.command}: ${option.subtitle}`}
                onPress={() => onPick(option.pick)}
                style={({ pressed }) => [
                  styles.optionRow,
                  pressed && styles.optionRowPressed,
                ]}
              >
                <View style={[styles.iconBadge, { backgroundColor: option.badgeBg }]}>
                  <Ionicons name={option.icon} size={18} color={option.iconColor} />
                </View>

                <View style={styles.optionCopy}>
                  <AppText numberOfLines={1} style={styles.optionTitle}>
                    {option.command}
                  </AppText>
                  <AppText numberOfLines={1} style={styles.optionSubtitle}>
                    {option.subtitle}
                  </AppText>
                </View>
              </Pressable>
            </Animated.View>
          ))}
        </ScrollView>
      </Animated.View>
    </>
  );
});

const styles = StyleSheet.create({
  dismissBackdrop: {
    position: 'absolute',
    top: -1200,
    bottom: -160,
    left: -40,
    right: -40,
    zIndex: 30,
  },
  popover: {
    position: 'absolute',
    bottom: '100%',
    left: 0,
    right: 0,
    marginBottom: 10,
    maxHeight: 260,
    backgroundColor: '#212124',
    borderRadius: 20,
    padding: 6,
    zIndex: 42,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 16,
  },
  headerRow: {
    paddingHorizontal: 10,
    paddingTop: 4,
    paddingBottom: 6,
  },
  headerLabel: {
    color: 'rgba(255, 255, 255, 0.42)',
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 15,
    letterSpacing: 0.2,
  },
  list: {
    maxHeight: 220,
  },
  optionRow: {
    minHeight: 50,
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  optionRowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    transform: [{ scale: 0.96 }],
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionCopy: {
    flex: 1,
    justifyContent: 'center',
    gap: 1,
  },
  optionTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    lineHeight: 18,
  },
  optionSubtitle: {
    color: 'rgba(255, 255, 255, 0.46)',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 16,
  },
});
