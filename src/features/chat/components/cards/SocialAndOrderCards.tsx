import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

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

export type LimitOrderCardData = Extract<OtakuCard, { type: 'limit_order' }>;

export type DcaScheduleCardData = Extract<OtakuCard, { type: 'dca_schedule' }>;

function shortDate(raw: string): string {
  const parsed = new Date(raw);

  if (Number.isNaN(parsed.getTime())) {
    return raw.slice(0, 16);
  }

  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export type TokenLaunchSubmitDraft = {
  readonly name: string;
  readonly ticker: string;
  readonly description: string;
  readonly preset: 'meme' | 'indie' | 'custom';
  readonly imageUrl: string | null;
  readonly websiteUrl: string | null;
  readonly twitterUrl: string | null;
  readonly telegramUrl: string | null;
  readonly initialBuySol: number | null;
};

type TokenLaunchPreset = 'meme' | 'indie' | 'custom';

const TOKEN_LAUNCH_PRESETS: readonly TokenLaunchPreset[] = ['meme', 'indie', 'custom'];

function platformLabel(platform: TokenLaunchCardData['platform']): string {
  if (platform === 'jupiter_studio') return 'Jupiter Studio';

  if (platform === 'pump') return 'Pump.fun';

  if (platform === 'bags') return 'Bags.fm';

  return 'LetsBonk';
}

function presetLabel(preset: TokenLaunchPreset): string {
  if (preset === 'indie') return 'Indie';

  if (preset === 'custom') return 'Custom';

  return 'Meme';
}

function shortMintAddress(mint: string): string {
  if (mint.length <= 12) return mint;

  return `${mint.slice(0, 6)}...${mint.slice(-4)}`;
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
  onLaunchToken,
  onReviewLaunch,
}: {
  card: TokenLaunchCardData;
  onLaunchToken?: (draft: TokenLaunchSubmitDraft) => void;
  onReviewLaunch?: () => void;
}) {
  const { formatCompact } = useCardCurrencyFormatters();
  const initialPreset: TokenLaunchPreset = card.preset ?? 'meme';
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(card.name);
  const [draftTicker, setDraftTicker] = useState(card.ticker);
  const [draftDescription, setDraftDescription] = useState(card.description);
  const [draftPreset, setDraftPreset] = useState<TokenLaunchPreset>(initialPreset);

  useEffect(() => {
    setDraftName(card.name);
    setDraftTicker(card.ticker);
    setDraftDescription(card.description);
    setDraftPreset(card.preset ?? 'meme');
  }, [card.name, card.ticker, card.description, card.preset]);

  const effectiveName = draftName.trim() || card.name;
  const effectiveTicker = (draftTicker.trim() || card.ticker).replace(/^\$/, '').toUpperCase();
  const effectiveDescription = draftDescription.trim() || card.description;

  const feePercentLabel =
    card.feeBps !== null ? `${(card.feeBps / 100).toFixed(2)}%` : undefined;

  return (
    <ChatCardSurface>
      <WebCardHeader
        title="Token Launch"
        pills={[
          { label: platformLabel(card.platform), tone: 'green' },
          { label: `${presetLabel(draftPreset)} Curve`, tone: 'neutral' },
          { label: card.status === 'ready' ? 'Ready' : 'Preview', tone: 'amber' },
        ]}
      />

      <View style={styles.identity}>
        <TokenAvatar uri={card.imageUrl} label={effectiveTicker} size={42} />
        <View style={styles.flexCol}>
          <AppText style={styles.title} numberOfLines={1}>
            {effectiveName} (${effectiveTicker})
          </AppText>
          <AppText style={styles.subtitle} numberOfLines={2}>
            {effectiveDescription}
          </AppText>
          {card.mintAddress ? (
            <AppText style={styles.metaCaption} numberOfLines={1}>
              Mint: {shortMintAddress(card.mintAddress)}
            </AppText>
          ) : null}
        </View>
        {onLaunchToken ? (
          <Pressable
            onPress={() => setIsEditing((prev) => !prev)}
            style={({ pressed }) => [styles.editToggle, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={isEditing ? 'Close launch editor' : 'Edit token launch parameters'}
          >
            <Ionicons name={isEditing ? 'close' : 'create-outline'} size={15} color="#D4D4D8" />
            <AppText style={styles.editToggleText}>{isEditing ? 'Done' : 'Edit'}</AppText>
          </Pressable>
        ) : null}
      </View>

      {isEditing ? (
        <View style={styles.editBox}>
          <View style={styles.editRow}>
            <View style={styles.editFieldHalf}>
              <AppText style={styles.editLabel}>Name</AppText>
              <TextInput
                value={draftName}
                onChangeText={setDraftName}
                placeholder="Token name"
                placeholderTextColor="#71717A"
                style={styles.editInput}
                maxLength={32}
              />
            </View>
            <View style={styles.editFieldSmall}>
              <AppText style={styles.editLabel}>Ticker</AppText>
              <TextInput
                value={draftTicker}
                onChangeText={setDraftTicker}
                placeholder="OTAKU"
                placeholderTextColor="#71717A"
                style={styles.editInput}
                autoCapitalize="characters"
                maxLength={12}
              />
            </View>
          </View>

          <View style={styles.editField}>
            <AppText style={styles.editLabel}>Description</AppText>
            <TextInput
              value={draftDescription}
              onChangeText={setDraftDescription}
              placeholder="Token description"
              placeholderTextColor="#71717A"
              style={[styles.editInput, styles.editInputMultiline]}
              multiline
              maxLength={240}
            />
          </View>

          <View style={styles.presetRow}>
            {TOKEN_LAUNCH_PRESETS.map((presetOption) => {
              const selected = draftPreset === presetOption;

              return (
                <Pressable
                  key={presetOption}
                  onPress={() => setDraftPreset(presetOption)}
                  style={({ pressed }) => [
                    styles.presetChip,
                    selected && styles.presetChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <AppText style={[styles.presetChipText, selected && styles.presetChipTextActive]}>
                    {presetLabel(presetOption)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.statsRow}>
        {card.initialMarketCapUsd !== null ? (
          <StatPill label="Start MC" value={formatCompact(card.initialMarketCapUsd)} />
        ) : (
          <StatPill label="Preset" value={presetLabel(draftPreset)} />
        )}
        {card.migrationMarketCapUsd !== null ? (
          <StatPill label="Grad MC" value={formatCompact(card.migrationMarketCapUsd)} />
        ) : (
          <StatPill
            label="Initial Buy"
            value={card.initialBuySol !== null ? `${card.initialBuySol} SOL` : 'None'}
          />
        )}
        {feePercentLabel ? <StatPill label="Fee" value={feePercentLabel} /> : null}
        {card.isLpLocked !== null ? (
          <StatPill label="LP" value={card.isLpLocked ? 'Locked' : 'Standard'} />
        ) : null}
      </View>

      <View style={styles.ctaRow}>
        {card.status === 'ready' && onReviewLaunch && !isEditing ? (
          <PrimaryCardButton
            label="Review & Approve Launch"
            tone="green"
            icon="shield-checkmark-outline"
            onPress={onReviewLaunch}
          />
        ) : onLaunchToken ? (
          <PrimaryCardButton
            label="Launch on Jupiter Studio"
            tone="green"
            icon="rocket-outline"
            onPress={() => {
              setIsEditing(false);
              onLaunchToken({
                name: effectiveName,
                ticker: effectiveTicker,
                description: effectiveDescription,
                preset: draftPreset,
                imageUrl: card.imageUrl,
                websiteUrl: card.websiteUrl,
                twitterUrl: card.twitterUrl,
                telegramUrl: card.telegramUrl,
                initialBuySol: card.initialBuySol,
              });
            }}
          />
        ) : null}

        {card.studioUrl ? (
          <PrimaryCardButton
            label="View on Studio"
            tone="neutral"
            icon="open-outline"
            onPress={() => {
              void safeOpenHttpsUrl(card.studioUrl);
            }}
          />
        ) : null}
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
  onCreateLimitOrder,
  onReviewPendingProposal,
}: {
  readonly card: LimitOrderCardData;
  readonly onCreateLimitOrder?: (card: LimitOrderCardData) => void;
  readonly onReviewPendingProposal?: () => void;
}) {
  const { formatPrice } = useCardCurrencyFormatters();

  return (
    <ChatCardSurface>
      <WebCardHeader
        title={`${card.orderType}`}
        pills={[
          { label: `${card.inputSymbol} → ${card.outputSymbol}` },
          {
            label:
              card.status === 'ready'
                ? 'Ready to Sign'
                : card.status === 'open'
                  ? 'Open'
                  : 'Preview',
            tone: card.status === 'ready' ? 'green' : card.status === 'open' ? 'green' : 'amber',
          },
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

      {card.status === 'ready' && onReviewPendingProposal ? (
        <PrimaryCardButton
          label="Review & Approve Order"
          tone="green"
          icon="shield-checkmark-outline"
          onPress={onReviewPendingProposal}
        />
      ) : onCreateLimitOrder ? (
        <PrimaryCardButton
          label={
            card.requiresTriggerAuth
              ? 'Connect & Create Limit Order'
              : 'Create On-Chain Limit Order'
          }
          tone="green"
          icon={card.requiresTriggerAuth ? 'key-outline' : 'flash-outline'}
          onPress={() => onCreateLimitOrder(card)}
        />
      ) : (
        <PrimaryCardButton
          label="Open in Swap"
          tone="neutral"
          icon="swap-horizontal"
          onPress={() => {
            router.push({
              pathname: '/(app)/swap',
              params: {
                inputMint: card.inputMint,
                inputSymbol: card.inputSymbol,
                initialAmount: card.inputAmount,
                outputMint: card.outputMint,
                outputSymbol: card.outputSymbol,
              },
            } as never);
          }}
        />
      )}
    </ChatCardSurface>
  );
});

export const DcaScheduleChatCard = memo(function DcaScheduleChatCard({
  card,
  onCreateDcaOrder,
  onReviewPendingProposal,
}: {
  readonly card: DcaScheduleCardData;
  readonly onCreateDcaOrder?: (card: DcaScheduleCardData) => void;
  readonly onReviewPendingProposal?: () => void;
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
            label:
              card.status === 'ready'
                ? 'Ready to Sign'
                : card.status === 'active'
                  ? 'Active'
                  : 'Preview',
            tone: card.status === 'ready' || card.status === 'active' ? 'green' : 'amber',
          },
        ]}
      />

      <View style={styles.orderBox}>
        <AppText style={styles.subtitle}>
          Total {card.totalAmount} {card.inputSymbol} ({card.completedOrders} / {card.totalOrders} orders)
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

      {card.status === 'ready' && onReviewPendingProposal ? (
        <PrimaryCardButton
          label="Review & Approve DCA"
          tone="green"
          icon="shield-checkmark-outline"
          onPress={onReviewPendingProposal}
        />
      ) : onCreateDcaOrder ? (
        <PrimaryCardButton
          label={card.requiresTriggerAuth ? 'Connect & Start DCA' : 'Start On-Chain DCA'}
          tone="green"
          icon={card.requiresTriggerAuth ? 'key-outline' : 'repeat-outline'}
          onPress={() => onCreateDcaOrder(card)}
        />
      ) : null}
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
    flexWrap: 'wrap',
    gap: 6,
  },
  metaCaption: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: '#A1A1AA',
    marginTop: 2,
  },
  editToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#252525',
  },
  editToggleText: {
    fontFamily: Fonts.semibold,
    fontSize: 12,
    color: '#D4D4D8',
  },
  editBox: {
    backgroundColor: '#252525',
    borderRadius: 14,
    padding: 10,
    gap: 8,
  },
  editRow: {
    flexDirection: 'row',
    gap: 8,
  },
  editField: {
    gap: 4,
  },
  editFieldHalf: {
    flex: 1,
    gap: 4,
  },
  editFieldSmall: {
    width: 96,
    gap: 4,
  },
  editLabel: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: '#A1A1AA',
  },
  editInput: {
    backgroundColor: '#1A1A1A',
    color: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#333333',
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontFamily: Fonts.medium,
    fontSize: 13,
  },
  editInputMultiline: {
    minHeight: 56,
    textAlignVertical: 'top',
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#333333',
  },
  presetChipActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  presetChipText: {
    fontFamily: Fonts.semibold,
    fontSize: 12,
    color: '#A1A1AA',
  },
  presetChipTextActive: {
    color: '#111111',
  },
  ctaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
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
