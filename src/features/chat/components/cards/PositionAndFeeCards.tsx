import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { OtakuCard } from '../../domain/structuredOutputSchema';
import {
  ChatCardSurface,
  PrimaryCardButton,
  StatPill,
  TokenAvatar,
  WebCardHeader,
  useCardCurrencyFormatters,
} from './CardPrimitives';

type PredictionPositionsCardData = Extract<OtakuCard, { type: 'prediction_positions' }>;

export type PredictionPositionCardItem = PredictionPositionsCardData['positions'][number];

type PerpPositionsCardData = Extract<OtakuCard, { type: 'perp_positions' }>;

export type PerpPositionCardItem = PerpPositionsCardData['positions'][number];

export type StudioFeesCardData = Extract<OtakuCard, { type: 'studio_fees' }>;

type LimitOrdersListCardData = Extract<OtakuCard, { type: 'limit_orders_list' }>;

export type LimitOrdersListItemData = LimitOrdersListCardData['orders'][number];

type DcaOrdersListCardData = Extract<OtakuCard, { type: 'dca_orders_list' }>;

export type DcaOrdersListItemData = DcaOrdersListCardData['orders'][number];

function shortAddress(address: string): string {
  if (address.length <= 12) {
    return address;
  }

  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export const PredictionPositionsChatCard = memo(function PredictionPositionsChatCard({
  card,
  onClosePredictionPosition,
  onClaimPredictionPosition,
}: {
  readonly card: PredictionPositionsCardData;
  readonly onClosePredictionPosition?: (item: PredictionPositionCardItem) => void;
  readonly onClaimPredictionPosition?: (item: PredictionPositionCardItem) => void;
}) {
  const { formatPrice } = useCardCurrencyFormatters();

  const pills: Array<{ readonly label: string; readonly tone: 'neutral' | 'green' | 'amber' }> = [
    { label: `${card.openCount} Open`, tone: 'neutral' },
  ];

  if (card.claimableCount > 0) {
    pills.push({ label: `${card.claimableCount} Claimable`, tone: 'green' });
  }

  pills.push({ label: `Value: ${formatPrice(card.totalValueUsd)}`, tone: 'amber' });

  return (
    <ChatCardSurface>
      <WebCardHeader title={card.title} pills={pills} />

      {card.positions.length > 0 ? (
        <ScrollView
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          style={styles.scrollList}
          contentContainerStyle={styles.listContent}
        >
          {card.positions.map((item) => {
            const pnlPositive = (item.pnlUsd ?? 0) >= 0;
            const sideIsYes = item.side === 'yes';

            return (
              <View key={item.positionPubkey} style={styles.rowCard}>
                <View style={styles.rowTop}>
                  <TokenAvatar uri={item.imageUrl} label={item.title} size={34} />

                  <View style={styles.rowMeta}>
                    <AppText style={styles.rowTitle} numberOfLines={2}>
                      {item.title}
                    </AppText>
                    <View style={styles.badgeRow}>
                      <View
                        style={[
                          styles.sidePill,
                          sideIsYes ? styles.sideYesBg : styles.sideNoBg,
                        ]}
                      >
                        <AppText
                          style={[
                            styles.sidePillText,
                            sideIsYes ? styles.positiveText : styles.negativeText,
                          ]}
                        >
                          {item.side.toUpperCase()}
                        </AppText>
                      </View>
                      <AppText style={styles.rowSubText} numberOfLines={1}>
                        {item.shares} shares
                      </AppText>
                    </View>
                  </View>

                  <View style={styles.rowRight}>
                    <AppText style={styles.valueText} numberOfLines={1}>
                      {formatPrice(item.valueUsd)}
                    </AppText>
                    {item.pnlUsd !== null ? (
                      <AppText
                        style={pnlPositive ? styles.positiveSubText : styles.negativeSubText}
                        numberOfLines={1}
                      >
                        {pnlPositive ? '+' : ''}
                        {formatPrice(item.pnlUsd)}
                      </AppText>
                    ) : null}
                  </View>
                </View>

                <View style={styles.rowFooter}>
                  <AppText style={styles.phaseText} numberOfLines={1}>
                    {item.claimed
                      ? 'Settled · Claimed'
                      : item.claimable
                        ? 'Winner · Ready to Cash Out'
                        : `Active (${item.phase})`}
                  </AppText>

                  {item.claimable && !item.claimed ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Claim winnings for ${item.title}`}
                      onPress={() => onClaimPredictionPosition?.(item)}
                      style={({ pressed }) => [
                        styles.inlineActionBtn,
                        styles.inlineClaimBtn,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Ionicons name="cash-outline" size={13} color="#FFFFFF" />
                      <AppText style={styles.inlineActionText}>Claim Winnings</AppText>
                    </Pressable>
                  ) : item.canClose ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Close position ${item.title}`}
                      onPress={() => onClosePredictionPosition?.(item)}
                      style={({ pressed }) => [
                        styles.inlineActionBtn,
                        styles.inlineCloseBtn,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Ionicons name="close-circle-outline" size={13} color="#FF453A" />
                      <AppText style={styles.inlineCloseText}>Close</AppText>
                    </Pressable>
                  ) : (
                    <View style={styles.mutedBadge}>
                      <AppText style={styles.mutedBadgeText}>
                        {item.claimed ? 'Claimed' : 'Locked'}
                      </AppText>
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <View style={styles.emptyBox}>
          <AppText style={styles.emptyText}>
            No prediction market positions found for this wallet.
          </AppText>
        </View>
      )}
    </ChatCardSurface>
  );
});

export const PerpPositionsChatCard = memo(function PerpPositionsChatCard({
  card,
  onClosePerpPosition,
}: {
  readonly card: PerpPositionsCardData;
  readonly onClosePerpPosition?: (item: PerpPositionCardItem) => void;
}) {
  const { formatPrice } = useCardCurrencyFormatters();
  const totalPositive = card.totalUnrealizedPnlUsd >= 0;

  return (
    <ChatCardSurface>
      <WebCardHeader
        title={card.title}
        pills={[
          { label: `${card.openCount} Open`, tone: 'neutral' },
          {
            label: `${totalPositive ? '+' : ''}${formatPrice(card.totalUnrealizedPnlUsd)} uPnL`,
            tone: totalPositive ? 'green' : 'red',
          },
        ]}
      />

      {card.positions.length > 0 ? (
        <ScrollView
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          style={styles.scrollList}
          contentContainerStyle={styles.listContent}
        >
          {card.positions.map((pos) => {
            const isLong = pos.side === 'long';
            const pnlPositive = pos.unrealizedPnlUsd >= 0;

            return (
              <View key={pos.id} style={styles.rowCard}>
                <View style={styles.rowTop}>
                  <TokenAvatar uri={null} label={pos.symbol} size={34} />

                  <View style={styles.rowMeta}>
                    <View style={styles.badgeRow}>
                      <AppText style={styles.rowTitle}>{pos.symbol}-PERP</AppText>
                      <View
                        style={[
                          styles.sidePill,
                          isLong ? styles.sideYesBg : styles.sideNoBg,
                        ]}
                      >
                        <AppText
                          style={[
                            styles.sidePillText,
                            isLong ? styles.positiveText : styles.negativeText,
                          ]}
                        >
                          {pos.side.toUpperCase()}
                          {pos.leverage !== null ? ` ${pos.leverage}x` : ''}
                        </AppText>
                      </View>
                    </View>
                    <AppText style={styles.rowSubText} numberOfLines={1}>
                      {pos.sizeBase} {pos.symbol} · {formatPrice(pos.notionalUsd)} notional
                    </AppText>
                  </View>

                  <View style={styles.rowRight}>
                    <AppText
                      style={pnlPositive ? styles.positiveValueText : styles.negativeValueText}
                      numberOfLines={1}
                    >
                      {pnlPositive ? '+' : ''}
                      {formatPrice(pos.unrealizedPnlUsd)}
                    </AppText>
                    <AppText style={styles.rowSubText} numberOfLines={1}>
                      Entry {formatPrice(pos.entryPrice)}
                    </AppText>
                  </View>
                </View>

                <View style={styles.rowFooter}>
                  <AppText style={styles.phaseText} numberOfLines={1}>
                    Mark {formatPrice(pos.markPrice)}
                  </AppText>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Close ${pos.symbol} perp position`}
                    onPress={() => onClosePerpPosition?.(pos)}
                    style={({ pressed }) => [
                      styles.inlineActionBtn,
                      styles.inlineCloseBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons name="close-circle-outline" size={13} color="#FF453A" />
                    <AppText style={styles.inlineCloseText}>Close Position</AppText>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <View style={styles.emptyBox}>
          <AppText style={styles.emptyText}>
            No open Phoenix perpetual futures positions for this wallet.
          </AppText>
        </View>
      )}
    </ChatCardSurface>
  );
});

export const StudioFeesChatCard = memo(function StudioFeesChatCard({
  card,
  onClaimStudioFees,
  onReviewPendingProposal,
}: {
  readonly card: StudioFeesCardData;
  readonly onClaimStudioFees?: (card: StudioFeesCardData) => void;
  readonly onReviewPendingProposal?: () => void;
}) {
  const quoteDecimals = card.quoteSymbol === 'SOL' ? 4 : 2;
  const unclaimedLabel = `${card.unclaimedUi.toFixed(quoteDecimals)} ${card.quoteSymbol}`;
  const totalLabel = `${card.totalUi.toFixed(quoteDecimals)} ${card.quoteSymbol}`;

  const tokenHeading =
    card.tokenName && card.tokenSymbol
      ? `${card.tokenName} ($${card.tokenSymbol})`
      : card.mintAddress
        ? `Token ${shortAddress(card.mintAddress)}`
        : 'Dynamic Bonding Curve Pool';

  return (
    <ChatCardSurface>
      <WebCardHeader
        title={card.title}
        pills={[
          { label: card.quoteSymbol, tone: 'neutral' },
          {
            label:
              card.status === 'ready'
                ? 'Ready to Sign'
                : card.canClaim
                  ? 'Fees Claimable'
                  : '0 Unclaimed',
            tone: card.status === 'ready' ? 'amber' : card.canClaim ? 'green' : 'neutral',
          },
        ]}
      />

      <View style={styles.poolBanner}>
        <TokenAvatar uri={null} label={card.tokenSymbol ?? 'JUP'} size={36} />
        <View style={styles.rowMeta}>
          <AppText style={styles.rowTitle} numberOfLines={1}>
            {tokenHeading}
          </AppText>
          <AppText style={styles.rowSubText} numberOfLines={1}>
            Pool: {shortAddress(card.poolAddress)}
          </AppText>
        </View>
      </View>

      <View style={styles.statsRow}>
        <StatPill
          label="Unclaimed Fees"
          value={unclaimedLabel}
          tone={card.canClaim ? 'positive' : 'neutral'}
        />
        <StatPill label="Total Creator Fees" value={totalLabel} />
      </View>

      {card.status === 'ready' ? (
        <PrimaryCardButton
          label="Review & Approve Claim"
          tone="green"
          icon="shield-checkmark-outline"
          onPress={() => onReviewPendingProposal?.()}
        />
      ) : card.canClaim ? (
        <PrimaryCardButton
          label={`Claim ${unclaimedLabel}`}
          tone="green"
          icon="cash-outline"
          onPress={() => onClaimStudioFees?.(card)}
        />
      ) : (
        <View style={styles.emptyBox}>
          <AppText style={styles.emptyText}>No unclaimed creator fees available yet.</AppText>
        </View>
      )}
    </ChatCardSurface>
  );
});

export const LimitOrdersListChatCard = memo(function LimitOrdersListChatCard({
  card,
  onCancelLimitOrder,
  onConnectTrigger,
}: {
  readonly card: LimitOrdersListCardData;
  readonly onCancelLimitOrder?: (item: LimitOrdersListItemData) => void;
  readonly onConnectTrigger?: () => void;
}) {
  const { formatPrice } = useCardCurrencyFormatters();

  return (
    <ChatCardSurface>
      <WebCardHeader
        title={card.title}
        pills={[
          { label: `${card.openCount} Open`, tone: card.openCount > 0 ? 'green' : 'neutral' },
          { label: 'Jupiter Trigger V2', tone: 'neutral' },
        ]}
      />

      {card.requiresTriggerAuth ? (
        <View style={styles.authBox}>
          <AppText style={styles.emptyText}>
            Authorize your Jupiter Trigger V2 session to view and manage live on-chain limit orders.
          </AppText>
          {onConnectTrigger ? (
            <PrimaryCardButton
              label="Connect Jupiter Trigger"
              tone="green"
              icon="key-outline"
              onPress={onConnectTrigger}
            />
          ) : null}
        </View>
      ) : card.orders.length > 0 ? (
        <ScrollView
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          style={styles.scrollList}
          contentContainerStyle={styles.listContent}
        >
          {card.orders.map((item) => {
            const fillPct = item.fillPercent !== null ? Math.round(item.fillPercent * 100) : 0;

            return (
              <View key={item.orderId} style={styles.rowCard}>
                <View style={styles.rowTop}>
                  <TokenAvatar uri={null} label={item.outputSymbol} size={34} />
                  <View style={styles.rowMeta}>
                    <AppText style={styles.rowTitle} numberOfLines={1}>
                      {item.inputSymbol} → {item.outputSymbol}
                    </AppText>
                    <View style={styles.badgeRow}>
                      <View style={[styles.sidePill, styles.neutralPillBg]}>
                        <AppText style={[styles.sidePillText, styles.neutralPillText]}>
                          {item.orderType.toUpperCase()}
                        </AppText>
                      </View>
                      <AppText style={styles.rowSubText} numberOfLines={1}>
                        {item.triggerCondition ? `${item.triggerCondition} ` : ''}
                        {item.triggerPriceUsd !== null ? formatPrice(item.triggerPriceUsd) : item.orderState}
                      </AppText>
                    </View>
                  </View>
                  <View style={styles.rowRight}>
                    <AppText style={styles.valueText}>{fillPct}% filled</AppText>
                    <AppText style={styles.rowSubText}>{shortAddress(item.orderId)}</AppText>
                  </View>
                </View>

                <View style={styles.rowFooter}>
                  <AppText style={styles.phaseText} numberOfLines={1}>
                    State: {item.orderState}
                  </AppText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Cancel limit order ${item.inputSymbol} to ${item.outputSymbol}`}
                    onPress={() => onCancelLimitOrder?.(item)}
                    style={({ pressed }) => [
                      styles.inlineActionBtn,
                      styles.inlineCloseBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons name="close-circle-outline" size={13} color="#FF453A" />
                    <AppText style={styles.inlineCloseText}>Cancel Order</AppText>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <View style={styles.emptyBox}>
          <AppText style={styles.emptyText}>No open Jupiter Trigger limit orders for this wallet.</AppText>
        </View>
      )}
    </ChatCardSurface>
  );
});

export const DcaOrdersListChatCard = memo(function DcaOrdersListChatCard({
  card,
  onCancelDcaOrder,
  onConnectTrigger,
}: {
  readonly card: DcaOrdersListCardData;
  readonly onCancelDcaOrder?: (item: DcaOrdersListItemData) => void;
  readonly onConnectTrigger?: () => void;
}) {
  return (
    <ChatCardSurface>
      <WebCardHeader
        title={card.title}
        pills={[
          { label: `${card.activeCount} Active`, tone: card.activeCount > 0 ? 'green' : 'neutral' },
          { label: 'Jupiter DCA', tone: 'neutral' },
        ]}
      />

      {card.requiresTriggerAuth ? (
        <View style={styles.authBox}>
          <AppText style={styles.emptyText}>
            Authorize your Jupiter Trigger V2 session to inspect and manage active DCA schedules.
          </AppText>
          {onConnectTrigger ? (
            <PrimaryCardButton
              label="Connect Jupiter Trigger"
              tone="green"
              icon="key-outline"
              onPress={onConnectTrigger}
            />
          ) : null}
        </View>
      ) : card.orders.length > 0 ? (
        <ScrollView
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          style={styles.scrollList}
          contentContainerStyle={styles.listContent}
        >
          {card.orders.map((item) => {
            const fillPct = Math.round(item.fillPercent * 100);

            return (
              <View key={item.orderId} style={styles.rowCard}>
                <View style={styles.rowTop}>
                  <TokenAvatar uri={null} label={item.outputSymbol} size={34} />
                  <View style={styles.rowMeta}>
                    <AppText style={styles.rowTitle} numberOfLines={1}>
                      {item.inputSymbol} → {item.outputSymbol}
                    </AppText>
                    <View style={styles.badgeRow}>
                      <View style={[styles.sidePill, styles.sideYesBg]}>
                        <AppText style={[styles.sidePillText, styles.positiveText]}>
                          {item.frequencyLabel}
                        </AppText>
                      </View>
                      <AppText style={styles.rowSubText} numberOfLines={1}>
                        {item.roundsFilled}/{item.totalRounds} rounds
                      </AppText>
                    </View>
                  </View>
                  <View style={styles.rowRight}>
                    <AppText style={styles.positiveValueText}>{fillPct}%</AppText>
                    <AppText style={styles.rowSubText}>{item.displayState}</AppText>
                  </View>
                </View>

                <View style={styles.rowFooter}>
                  <AppText style={styles.phaseText} numberOfLines={1}>
                    {item.dcaMode === 'price_conditional' ? 'Price-Conditional' : 'Time-Based'} · {shortAddress(item.orderId)}
                  </AppText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Cancel DCA ${item.inputSymbol} to ${item.outputSymbol}`}
                    onPress={() => onCancelDcaOrder?.(item)}
                    style={({ pressed }) => [
                      styles.inlineActionBtn,
                      styles.inlineCloseBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons name="close-circle-outline" size={13} color="#FF453A" />
                    <AppText style={styles.inlineCloseText}>Cancel DCA</AppText>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <View style={styles.emptyBox}>
          <AppText style={styles.emptyText}>No active Jupiter DCA schedules found for this wallet.</AppText>
        </View>
      )}
    </ChatCardSurface>
  );
});

const styles = StyleSheet.create({
  scrollList: {
    maxHeight: 320,
  },
  listContent: {
    gap: 8,
  },
  rowCard: {
    backgroundColor: '#252525',
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowMeta: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  rowTitle: {
    fontFamily: Fonts.semibold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  rowSubText: {
    fontFamily: Fonts.regular,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.58)',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  sidePill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  sideYesBg: {
    backgroundColor: 'rgba(48, 209, 88, 0.16)',
  },
  sideNoBg: {
    backgroundColor: 'rgba(255, 69, 58, 0.16)',
  },
  sidePillText: {
    fontFamily: Fonts.semibold,
    fontSize: 10.5,
  },
  positiveText: {
    color: '#30D158',
  },
  negativeText: {
    color: '#FF453A',
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  valueText: {
    fontFamily: Fonts.semibold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  positiveValueText: {
    fontFamily: Fonts.semibold,
    fontSize: 13.5,
    color: '#30D158',
  },
  negativeValueText: {
    fontFamily: Fonts.semibold,
    fontSize: 13.5,
    color: '#FF453A',
  },
  positiveSubText: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#30D158',
  },
  negativeSubText: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#FF453A',
  },
  rowFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  phaseText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  inlineActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  inlineClaimBtn: {
    backgroundColor: '#27C840',
  },
  inlineCloseBtn: {
    backgroundColor: 'rgba(255, 69, 58, 0.16)',
  },
  inlineActionText: {
    fontFamily: Fonts.semibold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  inlineCloseText: {
    fontFamily: Fonts.semibold,
    fontSize: 12,
    color: '#FF453A',
  },
  mutedBadge: {
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  mutedBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.55)',
  },
  poolBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#252525',
    borderRadius: 14,
    padding: 10,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  emptyBox: {
    backgroundColor: '#252525',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  authBox: {
    backgroundColor: '#252525',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 12,
    gap: 10,
  },
  neutralPillBg: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  neutralPillText: {
    color: 'rgba(255, 255, 255, 0.82)',
  },
  emptyText: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.6)',
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
});
