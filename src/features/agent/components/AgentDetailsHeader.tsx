import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { AgentStatus } from '../domain/agentTypes';

type AgentDetailsHeaderProps = {
  name: string;
  status: AgentStatus;
  onBack: () => void;
};

export const AgentDetailsHeader = memo(function AgentDetailsHeader({
  name,
  status,
  onBack,
}: AgentDetailsHeaderProps) {
  const isActive = status === 'active';

  return (
    <View style={styles.container}>
      {/* Back Button (Figma node 447:2568) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={onBack}
        style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
      >
        <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
      </Pressable>

      {/* Agent Title & Status Container (Figma node 447:2563) */}
      <View style={styles.statusPill}>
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
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 100,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
  },
  agentName: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    color: '#FFFFFF',
  },
  badge: {
    borderRadius: 100,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 11,
    color: '#FFFFFF',
    textTransform: 'capitalize',
  },
});
