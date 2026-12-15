import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import {
  SKELETON_CARD_BONE_COLOR,
  SkeletonWaveGroup,
  useSkeletonClock,
} from '@/design/components/useSkeletonPulse';

type AgentListSkeletonProps = {
  rows?: number;
};

/** Loading skeleton shaped like AgentCard with static squircle shells and a smooth inner wave. */
export const AgentListSkeleton = memo(function AgentListSkeleton({
  rows = 4,
}: AgentListSkeletonProps) {
  const clock = useSkeletonClock();

  return (
    <View style={styles.container}>
      {Array.from({ length: rows }).map((_, index) => (
        <AppSquircle
          key={index}
          borderRadius={30}
          borderSmoothing={1}
          backgroundColor="#252525"
          style={styles.card}
        >
          <SkeletonWaveGroup progress={clock} index={index} style={styles.cardInner}>
            <View style={styles.topRow}>
              <View style={[styles.bone, styles.nameBone]} />
              <View style={[styles.bone, styles.badgeBone]} />
            </View>

            <View style={styles.middleRow}>
              <View style={[styles.bone, styles.chartBone]} />
              <View style={[styles.bone, styles.balanceBone]} />
            </View>

            <View style={styles.bottomRow}>
              <View style={[styles.bone, styles.metaBone]} />
              <View style={[styles.bone, styles.gainBone]} />
            </View>
          </SkeletonWaveGroup>
        </AppSquircle>
      ))}
    </View>
  );
});

/** Loading skeleton shaped like ChatRow cards with static squircle shells and a smooth inner wave. */
export const ChatListSkeleton = memo(function ChatListSkeleton({
  rows = 6,
}: AgentListSkeletonProps) {
  const clock = useSkeletonClock();

  return (
    <View style={styles.chatContainer}>
      {Array.from({ length: rows }).map((_, index) => (
        <AppSquircle
          key={index}
          borderRadius={20}
          borderSmoothing={1}
          backgroundColor="#252525"
          style={styles.chatCard}
        >
          <SkeletonWaveGroup progress={clock} index={index} style={styles.chatCardInner}>
            <View style={[styles.bone, styles.chatTitleBone]} />
            <View style={[styles.bone, styles.chatTimeBone]} />
          </SkeletonWaveGroup>
        </AppSquircle>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: 12,
    paddingTop: 4,
  },
  bone: {
    backgroundColor: SKELETON_CARD_BONE_COLOR,
  },
  card: {
    padding: 20,
  },
  cardInner: {
    gap: 18,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nameBone: {
    width: 132,
    height: 16,
    borderRadius: 8,
  },
  badgeBone: {
    width: 58,
    height: 22,
    borderRadius: 11,
  },
  middleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chartBone: {
    width: 136,
    height: 24,
    borderRadius: 8,
  },
  balanceBone: {
    width: 88,
    height: 24,
    borderRadius: 8,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaBone: {
    width: 152,
    height: 12,
    borderRadius: 6,
  },
  gainBone: {
    width: 48,
    height: 12,
    borderRadius: 6,
  },
  chatContainer: {
    gap: 10,
    paddingTop: 4,
  },
  chatCard: {
    height: 67,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  chatCardInner: {
    flex: 1,
    justifyContent: 'space-between',
  },
  chatTitleBone: {
    width: '62%',
    height: 14,
    borderRadius: 7,
  },
  chatTimeBone: {
    width: 92,
    height: 11,
    borderRadius: 5,
  },
});
