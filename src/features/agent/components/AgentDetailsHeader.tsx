import { Ionicons } from '@expo/vector-icons';
import { memo, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { RaccoonExpression, RaccoonForm } from '../data/agentStrategies';
import type { AgentStatus, AgentWorkspaceTab } from '../domain/agentTypes';
import { RaccoonAvatar } from './RaccoonAvatar';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface WorkspaceMenuItem {
  readonly id: AgentWorkspaceTab;
  readonly label: string;
  readonly subtitle: string;
  readonly icon: IoniconName;
}

const WORKSPACE_MENU_ITEMS: readonly WorkspaceMenuItem[] = [
  {
    id: 'wallet',
    label: 'Wallet',
    subtitle: 'Balance, holdings & activity',
    icon: 'wallet-outline',
  },
  {
    id: 'chat',
    label: 'Chat',
    subtitle: 'Live instructions & thoughts',
    icon: 'chatbubble-ellipses-outline',
  },
  {
    id: 'memory',
    label: 'Memory',
    subtitle: 'Mission, rules & watchlists',
    icon: 'sparkles-outline',
  },
];

type AgentDetailsHeaderProps = {
  name: string;
  status: AgentStatus;
  activeTab: AgentWorkspaceTab;
  onSelectTab: (tab: AgentWorkspaceTab) => void;
  avatarForm?: RaccoonForm;
  avatarColor?: string;
  avatarExpression?: RaccoonExpression;
  onBack: () => void;
};

export const AgentDetailsHeader = memo(function AgentDetailsHeader({
  name,
  status,
  activeTab,
  onSelectTab,
  avatarForm,
  avatarColor,
  avatarExpression,
  onBack,
}: AgentDetailsHeaderProps) {
  const isActive = status === 'active';
  const [menuOpen, setMenuOpen] = useState(false);

  const handleSelect = (tab: AgentWorkspaceTab) => {
    setMenuOpen(false);
    onSelectTab(tab);
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.container}>
        {/* Left: Back Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={4}
          onPress={onBack}
          style={({ pressed }) => [styles.circleButton, pressed && styles.pressedScale]}
        >
          <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
        </Pressable>

        {/* Center: Agent Avatar, Title & Status Pill */}
        <View style={styles.statusPill}>
          <RaccoonAvatar
            form={avatarForm}
            color={avatarColor}
            expression={avatarExpression ?? (isActive ? 'idle' : 'sleepy')}
            size={30}
            interactive={true}
          />
          <AppText style={styles.agentName} numberOfLines={1}>
            {name}
          </AppText>
          <View
            style={[
              styles.badge,
              { backgroundColor: isActive ? '#27C840' : '#FEBC2F' },
            ]}
          >
            <AppText style={styles.badgeText}>
              {isActive ? 'Active' : 'Stopped'}
            </AppText>
          </View>
        </View>

        {/* Right: Sandwich Menu Button (Wallet / Chat / Memory) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Switch agent view: Wallet, Chat, or Memory"
          accessibilityState={{ expanded: menuOpen }}
          hitSlop={4}
          onPress={() => setMenuOpen((prev) => !prev)}
          style={({ pressed }) => [
            styles.circleButton,
            menuOpen && styles.circleButtonActive,
            pressed && styles.pressedScale,
          ]}
        >
          <Ionicons
            name={menuOpen ? 'close' : 'menu'}
            size={20}
            color="#FFFFFF"
          />
        </Pressable>
      </View>

      {/* Dropdown Popover */}
      {menuOpen ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss agent menu"
            onPress={() => setMenuOpen(false)}
            style={styles.backdrop}
          />

          <Animated.View
            entering={FadeInDown.duration(150)}
            exiting={FadeOutUp.duration(110)}
            style={styles.dropdown}
          >
            {WORKSPACE_MENU_ITEMS.map((item) => {
              const selected = activeTab === item.id;

              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected }}
                  onPress={() => handleSelect(item.id)}
                  style={({ pressed }) => [
                    styles.menuRow,
                    selected && styles.menuRowSelected,
                    pressed && styles.menuRowPressed,
                  ]}
                >
                  <View style={styles.menuIconBadge}>
                    <Ionicons
                      name={item.icon}
                      size={18}
                      color="rgba(255, 255, 255, 0.88)"
                    />
                  </View>

                  <View style={styles.menuCopy}>
                    <AppText style={styles.menuTitle}>{item.label}</AppText>
                    <AppText numberOfLines={1} style={styles.menuSubtitle}>
                      {item.subtitle}
                    </AppText>
                  </View>

                  {selected ? (
                    <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                  ) : null}
                </Pressable>
              );
            })}
          </Animated.View>
        </>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    zIndex: 50,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  circleButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  circleButtonActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 100,
    paddingLeft: 8,
    paddingRight: 12,
    paddingVertical: 6,
    gap: 8,
    flexShrink: 1,
    minWidth: 0,
  },
  agentName: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    color: '#FFFFFF',
    flexShrink: 1,
  },
  badge: {
    borderRadius: 100,
    paddingHorizontal: 8,
    paddingVertical: 3,
    flexShrink: 0,
  },
  badgeText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 11,
    color: '#FFFFFF',
    textTransform: 'capitalize',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: -20,
    right: -20,
    height: 1200,
    zIndex: 55,
  },
  // Concentric geometry: outer 20 -> row 14 (20 - 6) -> badge 10 (14 - 4)
  dropdown: {
    position: 'absolute',
    top: 62,
    right: 20,
    width: 248,
    backgroundColor: '#212124',
    borderRadius: 20,
    padding: 6,
    zIndex: 60,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 16,
    gap: 2,
  },
  menuRow: {
    minHeight: 50,
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  menuRowSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  menuRowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    transform: [{ scale: 0.96 }],
  },
  menuIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuCopy: {
    flex: 1,
    gap: 1,
  },
  menuTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    lineHeight: 18,
  },
  menuSubtitle: {
    color: 'rgba(255, 255, 255, 0.46)',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 16,
  },
  pressedScale: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
});
