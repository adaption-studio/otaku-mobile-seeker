import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo, useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { pickChatImage } from '@/services/chat/chatAttachments';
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

export type TokenLaunchVenue = 'jupiter_studio' | 'bags' | 'pump';

export type TokenLaunchImageMime = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

export type TokenLaunchSubmitDraft = {
  readonly platform: TokenLaunchVenue;
  readonly name: string;
  readonly ticker: string;
  readonly description: string;
  readonly preset: 'meme' | 'indie' | 'custom';
  readonly bagsProtocol?: 'meteora' | 'raydium';
  readonly mayhemMode?: boolean;
  readonly imageUrl: string | null;
  readonly imageBytesBase64?: string | null;
  readonly imageContentType?: TokenLaunchImageMime | null;
  readonly websiteUrl: string | null;
  readonly twitterUrl: string | null;
  readonly telegramUrl: string | null;
  readonly initialBuySol: number | null;
};

type TokenLaunchPreset = 'meme' | 'indie' | 'custom';

const TOKEN_LAUNCH_PRESETS: readonly TokenLaunchPreset[] = ['meme', 'indie', 'custom'];

const TOKEN_LAUNCH_VENUES: readonly {
  readonly id: TokenLaunchVenue;
  readonly label: string;
}[] = [
  { id: 'jupiter_studio', label: 'Standard' },
  { id: 'bags', label: 'Creator Pool' },
  { id: 'pump', label: 'Bonding Curve' },
];

function normalizeVenue(platform: TokenLaunchCardData['platform']): TokenLaunchVenue {
  if (platform === 'bags' || platform === 'pump') return platform;

  return 'jupiter_studio';
}

function extractInlineImageFromDataUrl(
  dataUrl: string,
): { readonly bytesBase64: string; readonly contentType: TokenLaunchImageMime } | null {
  const match = /^data:(image\/(?:jpeg|png|gif|webp));base64,([A-Za-z0-9+/=\s]+)$/u.exec(
    dataUrl.trim(),
  );

  if (!match) return null;

  const mime = match[1];
  const base64 = (match[2] ?? '').replace(/\s+/gu, '');

  if (
    base64.length === 0 ||
    (mime !== 'image/jpeg' && mime !== 'image/png' && mime !== 'image/gif' && mime !== 'image/webp')
  ) {
    return null;
  }

  return { bytesBase64: base64, contentType: mime };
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

  const [draftPlatform, setDraftPlatform] = useState<TokenLaunchVenue>(() =>
    normalizeVenue(card.platform),
  );

  const [draftName, setDraftName] = useState(card.name);
  const [draftTicker, setDraftTicker] = useState(card.ticker);
  const [draftDescription, setDraftDescription] = useState(card.description);
  const [draftPreset, setDraftPreset] = useState<TokenLaunchPreset>(initialPreset);
  const [draftBagsProtocol, setDraftBagsProtocol] = useState<'meteora' | 'raydium'>('meteora');

  const [draftInitialBuySol, setDraftInitialBuySol] = useState(
    card.initialBuySol !== null ? String(card.initialBuySol) : '',
  );

  const [draftMayhemMode, setDraftMayhemMode] = useState(false);
  const [pickedImageUri, setPickedImageUri] = useState<string | null>(null);
  const [pickedImageBytes, setPickedImageBytes] = useState<string | null>(null);
  const [pickedImageMime, setPickedImageMime] = useState<TokenLaunchImageMime | null>(null);

  useEffect(() => {
    setDraftPlatform(normalizeVenue(card.platform));
    setDraftName(card.name);
    setDraftTicker(card.ticker);
    setDraftDescription(card.description);
    setDraftPreset(card.preset ?? 'meme');
    setDraftInitialBuySol(card.initialBuySol !== null ? String(card.initialBuySol) : '');
  }, [card.platform, card.name, card.ticker, card.description, card.preset, card.initialBuySol]);

  const handlePickTokenImage = useCallback(async () => {
    const picked = await pickChatImage();

    if (!picked || !picked.dataUrl) {
      return;
    }

    const parsed = extractInlineImageFromDataUrl(picked.dataUrl);

    if (!parsed) {
      return;
    }

    setPickedImageUri(picked.uri);
    setPickedImageBytes(parsed.bytesBase64);
    setPickedImageMime(parsed.contentType);
  }, []);

  const effectiveName = draftName.trim() || card.name;
  const effectiveTicker = (draftTicker.trim() || card.ticker).replace(/^\$/, '').toUpperCase();
  const effectiveDescription = draftDescription.trim() || card.description;
  const effectiveArtworkUri = pickedImageUri ?? card.imageUrl;

  const parsedBuySol = Number(draftInitialBuySol.trim());

  const effectiveInitialBuySol =
    draftInitialBuySol.trim().length > 0 && Number.isFinite(parsedBuySol) && parsedBuySol > 0
      ? Math.min(parsedBuySol, 100)
      : card.initialBuySol;

  const platformChanged = draftPlatform !== normalizeVenue(card.platform);
  const hasCustomImage = pickedImageBytes !== null;

  const feePercentLabel =
    card.feeBps !== null ? `${(card.feeBps / 100).toFixed(2)}%` : undefined;

  const launchButtonLabel = 'Launch Token';

  const viewExternalLabel = 'View Token';

  return (
    <ChatCardSurface>
      <View style={styles.launchHeaderRow}>
        <View style={styles.launchHeaderLeft}>
          <AppText style={styles.launchCardHeading}>Token Launch</AppText>
          <View
            style={[
              styles.launchStatusBadge,
              card.status === 'ready' && !platformChanged && styles.launchStatusBadgeReady,
            ]}
          >
            <View
              style={[
                styles.launchStatusDot,
                card.status === 'ready' && !platformChanged && styles.launchStatusDotReady,
              ]}
            />
            <AppText
              style={[
                styles.launchStatusText,
                card.status === 'ready' && !platformChanged && styles.launchStatusTextReady,
              ]}
            >
              {card.status === 'ready' && !platformChanged ? 'Ready' : 'Draft'}
            </AppText>
          </View>
        </View>

        {onLaunchToken ? (
          <Pressable
            onPress={() => setIsEditing((prev) => !prev)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={({ pressed }) => [styles.editToggle, pressed && styles.pressedScale]}
            accessibilityRole="button"
            accessibilityLabel={isEditing ? 'Close launch editor' : 'Edit token launch parameters'}
          >
            <Ionicons name={isEditing ? 'checkmark' : 'create-outline'} size={14} color="#D4D4D8" />
            <AppText style={styles.editToggleText}>{isEditing ? 'Done' : 'Edit'}</AppText>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.launchHeroRow}>
        <Pressable
          onPress={() => {
            if (onLaunchToken) {
              void handlePickTokenImage();
            }
          }}
          disabled={!onLaunchToken}
          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          style={({ pressed }) => [
            styles.artworkButton,
            pressed && onLaunchToken && styles.pressedScale,
          ]}
          accessibilityRole="button"
          accessibilityLabel={effectiveArtworkUri ? 'Change token artwork' : 'Upload token artwork'}
        >
          {effectiveArtworkUri ? (
            <Image
              source={{ uri: effectiveArtworkUri }}
              style={styles.artworkImage}
              contentFit="cover"
              transition={150}
            />
          ) : (
            <TokenAvatar uri={null} label={effectiveTicker} size={56} />
          )}
          {onLaunchToken ? (
            <View style={styles.artworkBadge}>
              <Ionicons name="camera" size={11} color="#FFFFFF" />
            </View>
          ) : null}
        </Pressable>

        <View style={styles.flexCol}>
          <View style={styles.launchNameLine}>
            <AppText style={styles.launchTokenName} numberOfLines={1}>
              {effectiveName}
            </AppText>
            <View style={styles.launchTickerBadge}>
              <AppText style={styles.launchTickerText}>${effectiveTicker}</AppText>
            </View>
          </View>
          <AppText style={styles.subtitle} numberOfLines={2}>
            {effectiveDescription}
          </AppText>
          {card.mintAddress && !platformChanged ? (
            <AppText style={styles.metaCaption} numberOfLines={1}>
              Mint · {shortMintAddress(card.mintAddress)}
            </AppText>
          ) : null}
        </View>
      </View>

      {isEditing ? (
        <View style={styles.editBox}>
          <View style={styles.venueTrack}>
            {TOKEN_LAUNCH_VENUES.map((venue) => {
              const active = draftPlatform === venue.id;

              return (
                <Pressable
                  key={venue.id}
                  onPress={() => setDraftPlatform(venue.id)}
                  style={({ pressed }) => [
                    styles.venuePill,
                    active && styles.venuePillActive,
                    pressed && styles.pressedScale,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Launch mode ${venue.label}`}
                >
                  <AppText style={[styles.venuePillText, active && styles.venuePillTextActive]}>
                    {venue.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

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
                maxLength={10}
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

          {draftPlatform === 'jupiter_studio' ? (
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
                      pressed && styles.pressedScale,
                    ]}
                  >
                    <AppText style={[styles.presetChipText, selected && styles.presetChipTextActive]}>
                      {presetLabel(presetOption)}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {draftPlatform === 'bags' ? (
            <View style={styles.editRow}>
              <View style={styles.editFieldHalf}>
                <AppText style={styles.editLabel}>Pool Mode</AppText>
                <View style={styles.presetRow}>
                  {(['meteora', 'raydium'] as const).map((proto) => {
                    const selected = draftBagsProtocol === proto;

                    return (
                      <Pressable
                        key={proto}
                        onPress={() => setDraftBagsProtocol(proto)}
                        style={({ pressed }) => [
                          styles.presetChip,
                          selected && styles.presetChipActive,
                          pressed && styles.pressedScale,
                        ]}
                      >
                        <AppText
                          style={[styles.presetChipText, selected && styles.presetChipTextActive]}
                        >
                          {proto === 'meteora' ? 'Dynamic' : 'Classic'}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              <View style={styles.editFieldSmall}>
                <AppText style={styles.editLabel}>Dev Buy (SOL)</AppText>
                <TextInput
                  value={draftInitialBuySol}
                  onChangeText={setDraftInitialBuySol}
                  placeholder="0"
                  placeholderTextColor="#71717A"
                  style={styles.editInput}
                  keyboardType="decimal-pad"
                  maxLength={8}
                />
              </View>
            </View>
          ) : null}

          {draftPlatform === 'pump' ? (
            <Pressable
              onPress={() => setDraftMayhemMode((prev) => !prev)}
              style={({ pressed }) => [styles.toggleRow, pressed && styles.pressedScale]}
              accessibilityRole="switch"
              accessibilityState={{ checked: draftMayhemMode }}
            >
              <View style={styles.flexCol}>
                <AppText style={styles.editLabel}>High-Volatility Curve</AppText>
                <AppText style={styles.metaCaption}>Optional bonding curve mode</AppText>
              </View>
              <View style={[styles.togglePill, draftMayhemMode && styles.togglePillActive]}>
                <AppText
                  style={[styles.presetChipText, draftMayhemMode && styles.presetChipTextActive]}
                >
                  {draftMayhemMode ? 'On' : 'Off'}
                </AppText>
              </View>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View style={styles.launchMetricsStrip}>
        {draftPlatform === 'jupiter_studio' ? (
          <>
            <View style={styles.launchMetricCell}>
              <AppText style={styles.launchMetricLabel}>Start Cap</AppText>
              <AppText style={styles.launchMetricValue}>
                {card.initialMarketCapUsd !== null
                  ? formatCompact(card.initialMarketCapUsd)
                  : presetLabel(draftPreset)}
              </AppText>
            </View>
            <View style={styles.launchMetricDivider} />
            <View style={styles.launchMetricCell}>
              <AppText style={styles.launchMetricLabel}>Graduation</AppText>
              <AppText style={styles.launchMetricValue}>
                {card.migrationMarketCapUsd !== null
                  ? formatCompact(card.migrationMarketCapUsd)
                  : '$69K'}
              </AppText>
            </View>
            <View style={styles.launchMetricDivider} />
            <View style={styles.launchMetricCell}>
              <AppText style={styles.launchMetricLabel}>Fee</AppText>
              <AppText style={styles.launchMetricValue}>{feePercentLabel ?? '1.00%'}</AppText>
            </View>
          </>
        ) : draftPlatform === 'bags' ? (
          <>
            <View style={styles.launchMetricCell}>
              <AppText style={styles.launchMetricLabel}>Curve</AppText>
              <AppText style={styles.launchMetricValue}>
                {draftBagsProtocol === 'raydium' ? 'Classic' : 'Dynamic'}
              </AppText>
            </View>
            <View style={styles.launchMetricDivider} />
            <View style={styles.launchMetricCell}>
              <AppText style={styles.launchMetricLabel}>Dev Buy</AppText>
              <AppText style={styles.launchMetricValue}>
                {effectiveInitialBuySol !== null ? `${effectiveInitialBuySol} SOL` : 'None'}
              </AppText>
            </View>
            <View style={styles.launchMetricDivider} />
            <View style={styles.launchMetricCell}>
              <AppText style={styles.launchMetricLabel}>Creator Fee</AppText>
              <AppText style={styles.launchMetricValue}>100%</AppText>
            </View>
          </>
        ) : (
          <>
            <View style={styles.launchMetricCell}>
              <AppText style={styles.launchMetricLabel}>Standard</AppText>
              <AppText style={styles.launchMetricValue}>Token-2022</AppText>
            </View>
            <View style={styles.launchMetricDivider} />
            <View style={styles.launchMetricCell}>
              <AppText style={styles.launchMetricLabel}>Curve</AppText>
              <AppText style={styles.launchMetricValue}>Bonding</AppText>
            </View>
            <View style={styles.launchMetricDivider} />
            <View style={styles.launchMetricCell}>
              <AppText style={styles.launchMetricLabel}>Volatility</AppText>
              <AppText style={styles.launchMetricValue}>
                {draftMayhemMode ? 'High' : 'Standard'}
              </AppText>
            </View>
          </>
        )}
      </View>

      <View style={styles.ctaRow}>
        {card.status === 'ready' && onReviewLaunch && !isEditing && !platformChanged && !hasCustomImage ? (
          <PrimaryCardButton
            label="Review & Approve Launch"
            tone="green"
            icon="shield-checkmark-outline"
            onPress={onReviewLaunch}
          />
        ) : onLaunchToken ? (
          <PrimaryCardButton
            label={launchButtonLabel}
            tone="green"
            icon="rocket-outline"
            onPress={() => {
              setIsEditing(false);
              onLaunchToken({
                platform: draftPlatform,
                name: effectiveName,
                ticker: effectiveTicker,
                description: effectiveDescription,
                preset: draftPreset,
                bagsProtocol: draftPlatform === 'bags' ? draftBagsProtocol : undefined,
                mayhemMode: draftPlatform === 'pump' ? draftMayhemMode : undefined,
                imageUrl: card.imageUrl,
                imageBytesBase64: pickedImageBytes,
                imageContentType: pickedImageMime,
                websiteUrl: card.websiteUrl,
                twitterUrl: card.twitterUrl,
                telegramUrl: card.telegramUrl,
                initialBuySol: draftPlatform === 'bags' ? effectiveInitialBuySol : null,
              });
            }}
          />
        ) : null}

        {card.studioUrl && !platformChanged ? (
          <PrimaryCardButton
            label={viewExternalLabel}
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
            // SAFETY: Expo Router typed routes omit optional query params on dynamic swap push.
            router.push({
              pathname: '/(app)/swap',
              params: {
                inputMint: card.inputMint,
                inputSymbol: card.inputSymbol,
                initialAmount: card.amount,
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
  venueTrack: {
    flexDirection: 'row',
    backgroundColor: '#161618',
    borderRadius: 14,
    padding: 3,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  venuePill: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
  },
  venuePillActive: {
    backgroundColor: '#FFFFFF',
  },
  venuePillText: {
    fontFamily: Fonts.semibold,
    fontSize: 12.5,
    color: '#A1A1AA',
  },
  venuePillTextActive: {
    color: '#111111',
  },
  artworkButton: {
    width: 56,
    height: 56,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1A1E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  artworkImage: {
    width: 56,
    height: 56,
    borderRadius: 13,
  },
  artworkBadge: {
    position: 'absolute',
    right: 3,
    bottom: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(17, 17, 19, 0.84)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 11,
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  togglePill: {
    minWidth: 48,
    minHeight: 28,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#252528',
  },
  togglePillActive: {
    backgroundColor: '#FFFFFF',
  },
  pressed: {
    opacity: 0.78,
  },
  pressedScale: {
    opacity: 0.9,
    transform: [{ scale: 0.96 }],
  },
  launchHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  launchHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  launchCardHeading: {
    fontFamily: Fonts.semibold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  launchStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  launchStatusBadgeReady: {
    backgroundColor: 'rgba(39, 200, 64, 0.16)',
  },
  launchStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F59E0B',
  },
  launchStatusDotReady: {
    backgroundColor: '#27C840',
  },
  launchStatusText: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#FBBF24',
  },
  launchStatusTextReady: {
    color: '#27C840',
  },
  launchHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#242427',
    borderRadius: 16,
    padding: 12,
  },
  launchNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  launchTokenName: {
    fontFamily: Fonts.semibold,
    fontSize: 15.5,
    color: '#FFFFFF',
    flexShrink: 1,
  },
  launchTickerBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  launchTickerText: {
    fontFamily: Fonts.semibold,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.78)',
  },
  launchMetricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#242427',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  launchMetricCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  launchMetricDivider: {
    width: StyleSheet.hairlineWidth,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  launchMetricLabel: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.48)',
  },
  launchMetricValue: {
    fontFamily: Fonts.semibold,
    fontSize: 13.5,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
});
