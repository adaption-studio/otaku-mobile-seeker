import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { OtakuCard } from '../../domain/structuredOutputSchema';
import {
  ChatCardSurface,
  PrimaryCardButton,
  safeOpenHttpsUrl,
  StatPill,
  TokenAvatar,
  useCardCurrencyFormatters,
  WebCardHeader,
} from './CardPrimitives';

type SocialFeedCardData = Extract<OtakuCard, { type: 'social_feed' }>;

type TweetCardData = Extract<OtakuCard, { type: 'tweet' }>;

type TokenLaunchCardData = Extract<OtakuCard, { type: 'token_launch' }>;

type LimitOrderCardData = Extract<OtakuCard, { type: 'limit_order' }>;

type DcaScheduleCardData = Extract<OtakuCard, { type: 'dca_schedule' }>;

function shortDate(raw: string): string {
  const parsed = new Date(raw);

  if (Number.isNaN(parsed.getTime())) {
    return raw.slice(0, 16);
  }

  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function platformLabel(platform: TokenLaunchCardData['platform']): string {
  if (platform === 'pump') return 'Pump.fun';

  if (platform === 'bags') return 'Bags.fm';

  return 'LetsBonk';
}

export const SocialFeedChatCard = memo(function SocialFeedChatCard({
  card,
}: {
  card: SocialFeedCardData;
}) {
  return (
    <ChatCardSurface>
      <WebCardHeader title={card.title} pills={[{ label: card.sourceLabel, tone: 'green' }]} />

      <View style={styles.list}>
        {card.items.slice(0, 6).map((item) => {
          const sentimentColor =
            item.sentiment === 'bullish'
              ? '#27C840'
              : item.sentiment === 'bearish'
                ? '#FF4245'
                : 'rgba(255,255,255,0.4)';

          return (
            <Pressable
              key={item.id}
              onPress={() => {
                if (item.url !== null) {
                  void safeOpenHttpsUrl(item.url);
                }
              }}
              style={({ pressed }) => [styles.feedItem, pressed && item.url !== null && styles.pressed]}
            >
              <View style={styles.feedHead}>
                <View style={styles.feedMeta}>
                  <View style={[styles.dot, { backgroundColor: sentimentColor }]} />
                  <AppText style={styles.feedSource} numberOfLines={1}>
                    {item.source} • {shortDate(item.publishedAt)}
                  </AppText>
                </View>
                {item.url !== null ? (
                  <Ionicons name="open-outline" size={13} color="rgba(255,255,255,0.5)" />
                ) : null}
              </View>

              <AppText style={styles.feedTitle} numberOfLines={2}>
                {item.title}
              </AppText>

              {item.summary.length > 0 ? (
                <AppText style={styles.feedSummary} numberOfLines={2}>
                  {item.summary}
                </AppText>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </ChatCardSurface>
  );
});

export const TweetChatCard = memo(function TweetChatCard({ card }: { card: TweetCardData }) {
  return (
    <ChatCardSurface>
      <View style={styles.rowBetween}>
        <View style={styles.identity}>
          <TokenAvatar uri={card.authorAvatarUrl} label={card.authorName} size={36} />
          <View style={styles.flexCol}>
            <View style={styles.nameRow}>
              <AppText style={styles.title} numberOfLines={1}>
                {card.authorName}
              </AppText>
              {card.verified ? (
                <Ionicons name="checkmark-circle" size={14} color="#3B82F6" />
              ) : null}
            </View>
            <AppText style={styles.subtitle} numberOfLines={1}>
              @{card.authorHandle} • {shortDate(card.createdAt)}
            </AppText>
          </View>
        </View>
      </View>

      <AppText style={styles.tweetBody}>{card.text}</AppText>

      <View style={styles.statsRow}>
        <StatPill label="Likes" value={card.likes !== null ? card.likes.toLocaleString() : '—'} />
        <StatPill
          label="Reposts"
          value={card.retweets !== null ? card.retweets.toLocaleString() : '—'}
        />
        <StatPill
          label="Replies"
          value={card.replies !== null ? card.replies.toLocaleString() : '—'}
        />
      </View>

      {card.tweetUrl !== null ? (
        <PrimaryCardButton
          label="View on X"
          tone="neutral"
          icon="open-outline"
          onPress={() => {
            void safeOpenHttpsUrl(card.tweetUrl);
          }}
        />
      ) : null}
    </ChatCardSurface>
  );
});

export const TokenLaunchChatCard = memo(function TokenLaunchChatCard({
  card,
}: {
  card: TokenLaunchCardData;
}) {
  return (
    <ChatCardSurface>
      <WebCardHeader
        title="Token Launch Preview"
        pills={[
          { label: platformLabel(card.platform), tone: 'green' },
          { label: card.status === 'ready' ? 'Ready' : 'Non-Custodial Preview', tone: 'amber' },
        ]}
      />

      <View style={styles.identity}>
        <TokenAvatar uri={card.imageUrl} label={card.ticker} size={42} />
        <View style={styles.flexCol}>
          <AppText style={styles.title} numberOfLines={1}>
            {card.name} (${card.ticker})
          </AppText>
          <AppText style={styles.subtitle} numberOfLines={2}>
            {card.description}
          </AppText>
        </View>
      </View>

      <View style={styles.statsRow}>
        <StatPill label="Platform" value={platformLabel(card.platform)} />
        <StatPill
          label="Initial Buy"
          value={card.initialBuySol !== null ? `${card.initialBuySol} SOL` : 'None'}
        />
      </View>

      <View style={styles.linksRow}>
        {card.websiteUrl !== null ? (
          <PrimaryCardButton
            label="Website"
            tone="neutral"
            icon="globe-outline"
            onPress={() => {
              void safeOpenHttpsUrl(card.websiteUrl);
            }}
          />
        ) : null}
        {card.twitterUrl !== null ? (
          <PrimaryCardButton
            label="X / Twitter"
            tone="neutral"
            icon="logo-twitter"
            onPress={() => {
              void safeOpenHttpsUrl(card.twitterUrl);
            }}
          />
        ) : null}
        {card.telegramUrl !== null ? (
          <PrimaryCardButton
            label="Telegram"
            tone="neutral"
            icon="paper-plane-outline"
            onPress={() => {
              void safeOpenHttpsUrl(card.telegramUrl);
            }}
          />
        ) : null}
      </View>
    </ChatCardSurface>
  );
});

export const LimitOrderChatCard = memo(function LimitOrderChatCard({
  card,
}: {
  card: LimitOrderCardData;
}) {
  const { formatPrice } = useCardCurrencyFormatters();

  return (
    <ChatCardSurface>
      <WebCardHeader
        title={`${card.orderType} Preview`}
        pills={[
          { label: `${card.inputSymbol} → ${card.outputSymbol}` },
          { label: card.status === 'open' ? 'Open' : 'Preview', tone: 'amber' },
        ]}
      />

      <View style={styles.orderBox}>
        <AppText style={styles.subtitle}>Order Size</AppText>
        <AppText style={styles.title}>
          {card.amount} {card.inputSymbol}
          {card.totalValueUsd !== null ? ` (${formatPrice(card.totalValueUsd)})` : ''}
        </AppText>
      </View>

      <View style={styles.statsRow}>
        <StatPill label="Current" value={formatPrice(card.currentPriceUsd)} />
        <StatPill label="Target" value={card.targetPriceLabel} tone="warning" />
        <StatPill label="Expiry" value={`${card.expiresInDays}d`} />
      </View>

      <PrimaryCardButton
        label="Open in Swap"
        tone="neutral"
        icon="swap-horizontal"
        onPress={() => {
          router.push({ pathname: '/(app)/swap', params: { inputToken: card.inputSymbol } });
        }}
      />
    </ChatCardSurface>
  );
});

export const DcaScheduleChatCard = memo(function DcaScheduleChatCard({
  card,
}: {
  card: DcaScheduleCardData;
}) {
  const progressRatio =
    card.totalOrders > 0 ? Math.min(1, Math.max(0.05, card.completedOrders / card.totalOrders)) : 0.05;

  return (
    <ChatCardSurface>
      <WebCardHeader
        title="DCA Order Schedule"
        pills={[
          { label: `${card.inputSymbol} → ${card.outputSymbol}` },
          {
            label: card.status === 'active' ? 'Active' : 'Preview',
            tone: card.status === 'active' ? 'green' : 'amber',
          },
        ]}
      />

      <View style={styles.orderBox}>
        <AppText style={styles.subtitle}>
          Progress ({card.completedOrders} / {card.totalOrders} orders)
        </AppText>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { flex: progressRatio }]} />
          <View style={{ flex: Math.max(0, 1 - progressRatio) }} />
        </View>
      </View>

      <View style={styles.statsRow}>
        <StatPill label="Per Order" value={`${card.orderAmount} ${card.inputSymbol}`} />
        <StatPill label="Frequency" value={card.frequency} />
        <StatPill label="Next" value={card.nextExecution} />
      </View>
    </ChatCardSurface>
  );
});

const styles = StyleSheet.create({
  list: {
    gap: 8,
  },
  feedItem: {
    backgroundColor: '#252525',
    borderRadius: 14,
    padding: 10,
    gap: 4,
  },
  feedHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  feedMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  feedSource: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.55)',
  },
  feedTitle: {
    fontFamily: Fonts.medium,
    fontSize: 13.5,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  feedSummary: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: 'rgba(255, 255, 255, 0.72)',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  flexCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  title: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: '#FFFFFF',
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  tweetBody: {
    fontFamily: Fonts.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: '#FFFFFF',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  linksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  orderBox: {
    backgroundColor: '#252525',
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  progressTrack: {
    flexDirection: 'row',
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  progressFill: {
    backgroundColor: '#27C840',
    borderRadius: 4,
  },
  pressed: {
    opacity: 0.78,
  },
});
