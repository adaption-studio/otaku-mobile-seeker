import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { memo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';
import { domainOf, type BrowserTab } from '../domain/browserTabs';

type TabSwitcherProps = {
  visible: boolean;
  tabs: BrowserTab[];
  activeTabId: string;
  onSelect: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: () => void;
  onDismiss: () => void;
};

/** Bottom-sheet tab manager (mirrors the legacy browser's tab list). */
export const TabSwitcher = memo(function TabSwitcher({
  visible,
  tabs,
  activeTabId,
  onSelect,
  onCloseTab,
  onNewTab,
  onDismiss,
}: TabSwitcherProps) {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onDismiss}>
      <Pressable style={styles.backdrop} onPress={onDismiss}>
        <BlurView
          intensity={45}
          tint="default"
          experimentalBlurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
        <Pressable style={styles.sheet} onPress={(event) => event.stopPropagation()}>
          <View style={styles.headerRow}>
            <AppText style={styles.title}>{t('browserUi.tabsTitle', { count: tabs.length })}</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('browserUi.newTab')}
              onPress={onNewTab}
              style={styles.newTabBtn}
            >
              <Ionicons name="add" size={20} color="#1A1A1A" />
              <AppText style={styles.newTabText}>{t('browserUi.newTab')}</AppText>
            </Pressable>
          </View>

          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {tabs.map((tab) => {
              const isActive = tab.id === activeTabId;

              return (
                <Pressable
                  key={tab.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Switch to ${domainOf(tab.url)}`}
                  onPress={() => onSelect(tab.id)}
                  style={[styles.row, isActive && styles.rowActive]}
                >
                  <View style={styles.rowBody}>
                    <AppText style={styles.rowTitle} numberOfLines={1}>
                      {tab.title || domainOf(tab.url)}
                    </AppText>
                    <AppText style={styles.rowUrl} numberOfLines={1}>
                      {domainOf(tab.url)}
                    </AppText>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close tab"
                    onPress={() => onCloseTab(tab.id)}
                    style={styles.closeBtn}
                    hitSlop={8}
                  >
                    <Ionicons name="close" size={16} color="rgba(255,255,255,0.6)" />
                  </Pressable>
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '70%',
    backgroundColor: '#1F1F1F',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    color: palette.sand,
    fontFamily: Fonts.displayMedium,
    fontSize: 18,
  },
  newTabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 100,
    backgroundColor: palette.white,
  },
  newTabText: {
    color: '#1A1A1A',
    fontFamily: Fonts.medium,
    fontSize: 13,
  },
  list: {
    flexGrow: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: '#252525',
    marginBottom: 8,
  },
  rowActive: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  rowUrl: {
    color: 'rgba(255,255,255,0.4)',
    fontFamily: Fonts.regular,
    fontSize: 12,
  },
  closeBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
});
