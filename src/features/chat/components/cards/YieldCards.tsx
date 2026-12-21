import { Ionicons } from '@expo/vector-icons';
import { memo, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { usePreferencesContext } from '@/shared/providers/PreferencesProvider';
import type { OtakuCard } from '../../domain/structuredOutputSchema';
import {
  ChatCardSurface,
  TokenAvatar,
  WebCardHeader,
  useCardCurrencyFormatters,
} from './CardPrimitives';
import {
  convertUsdToYieldTokenAmount,
  isYieldStablecoinSymbol,
  isYieldUsdInputSupported,
  resolveYieldTokenUsdPrice,
  sanitizeUsdDecimalInput,
} from './yieldAmountConversion';

type YieldOpportunitiesCardData = Extract<OtakuCard, { type: 'yield_opportunities' }>;

export type YieldOpportunityCardItem = YieldOpportunitiesCardData['opportunities'][number];

type YieldPositionsCardData = Extract<OtakuCard, { type: 'yield_positions' }>;

export type YieldPositionCardItem = YieldPositionsCardData['positions'][number];

export type YieldPositionPendingAction = YieldPositionCardItem['pendingActions'][number];

export type EnterYieldSubmitInput = {
  readonly yieldId: string;
  readonly amount: string;
  readonly validatorAddress?: string | null;
};

export type ExitYieldSubmitInput = {
  readonly yieldId: string;
  readonly amount?: string | null;
  readonly validatorAddress?: string | null;
  readonly useInstantExecution?: boolean;
};

export type ManageYieldSubmitInput = {
  readonly yieldId: string;
  readonly action: string;
  readonly passthrough: string;
  readonly amount?: string | null;
};

function formatCompactTvl(tvlUsd: number | null): string | null {
  if (tvlUsd === null || !Number.isFinite(tvlUsd) || tvlUsd <= 0) {
    return null;
  }

  if (tvlUsd >= 1_000_000_000) {
    return `$${(tvlUsd / 1_000_000_000).toFixed(2)}B TVL`;
  }

  if (tvlUsd >= 1_000_000) {
    return `$${(tvlUsd / 1_000_000).toFixed(1)}M TVL`;
  }

  if (tvlUsd >= 1_000) {
    return `$${(tvlUsd / 1_000).toFixed(0)}K TVL`;
  }

  return `$${tvlUsd.toFixed(0)} TVL`;
}

function formatMechanicsLabel(mechanicsType: YieldOpportunityCardItem['mechanicsType']): string {
  switch (mechanicsType) {
    case 'liquid-staking':
      return 'Liquid Stake';
    case 'staking':
      return 'Native Stake';
    case 'lending':
      return 'Lending';
    case 'vault':
      return 'Vault';
    case 'restaking':
      return 'Restake';
    default:
      return 'Earn';
  }
}

type YieldBalanceStatusBadge = {
  readonly label: string;
  readonly tone: 'green' | 'amber' | 'neutral';
};

function formatBalanceTypeLabel(balanceType: string): YieldBalanceStatusBadge {
  switch (balanceType.toLowerCase()) {
    case 'active':
      return { label: 'Earning', tone: 'green' };
    case 'entering':
      return { label: 'Activating', tone: 'amber' };
    case 'exiting':
      return { label: 'Unstaking', tone: 'amber' };
    case 'withdrawable':
    case 'claimable':
      return { label: 'Ready', tone: 'green' };
    default:
      return { label: balanceType, tone: 'neutral' };
  }
}

function formatPendingActionTitle(actionType: string, intent: string): string {
  const normalized = actionType.toUpperCase();

  if (normalized === 'CLAIM_REWARDS' || intent === 'claim') {
    return 'Claim Rewards';
  }

  if (normalized === 'WITHDRAW_ALL' || normalized === 'WITHDRAW' || normalized === 'CLAIM_UNSTAKED') {
    return 'Withdraw';
  }

  return actionType
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export const YieldOpportunitiesChatCard = memo(function YieldOpportunitiesChatCard({
  card,
  onEnterYield,
}: {
  readonly card: YieldOpportunitiesCardData;
  readonly onEnterYield?: (input: EnterYieldSubmitInput) => void;
}) {
  const { rates, solPriceUsd, refreshRates } = usePreferencesContext();
  const liveSolPriceUsd = solPriceUsd ?? rates?.solPriceUsd ?? null;

  const [expandedId, setExpandedId] = useState<string | null>(
    card.opportunities[0]?.id ?? null,
  );

  const [usdInput, setUsdInput] = useState<string>('');

  useEffect(() => {
    if (liveSolPriceUsd === null) {
      void refreshRates();
    }
  }, [liveSolPriceUsd, refreshRates]);

  const topApy = card.opportunities.reduce((max, item) => Math.max(max, item.apyPct), 0);

  const pills: Array<{ readonly label: string; readonly tone: 'neutral' | 'green' | 'amber' }> = [
    { label: `${card.opportunities.length} Yields`, tone: 'neutral' },
  ];

  if (topApy > 0) {
    pills.push({ label: `Up to ${topApy.toFixed(2)}% APY`, tone: 'green' });
  }

  return (
    <ChatCardSurface>
      <WebCardHeader title={card.title} pills={pills} />

      {card.subtitle ? (
        <AppText style={styles.subtitleText} numberOfLines={1}>
          {card.subtitle}
        </AppText>
      ) : null}

      {card.opportunities.length > 0 ? (
        <ScrollView
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          style={styles.scrollList}
          contentContainerStyle={styles.listContent}
        >
          {card.opportunities.map((opp) => {
            const isExpanded = expandedId === opp.id;
            const tvlLabel = formatCompactTvl(opp.tvlUsd);
            const isUsdSupported = isYieldUsdInputSupported(opp.tokenSymbol);
            const isStable = isYieldStablecoinSymbol(opp.tokenSymbol);
            const tokenUsdPrice = resolveYieldTokenUsdPrice(opp.tokenSymbol, liveSolPriceUsd);

            const conversion = isUsdSupported
              ? convertUsdToYieldTokenAmount(usdInput, tokenUsdPrice, opp.tokenSymbol)
              : null;

            const directTokenAmount = Number(usdInput.trim());

            const canSubmit = isUsdSupported
              ? conversion !== null
              : Number.isFinite(directTokenAmount) && directTokenAmount > 0;

            const ctaLabel =
              opp.mechanicsType === 'lending' || opp.mechanicsType === 'vault'
                ? `Deposit ${opp.tokenSymbol}`
                : `Stake ${opp.tokenSymbol}`;

            return (
              <View key={opp.id} style={styles.rowCard}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${opp.name} ${opp.apyPct.toFixed(2)}% ${opp.rateType}`}
                  onPress={() => setExpandedId((prev) => (prev === opp.id ? null : opp.id))}
                  style={({ pressed }) => [styles.rowTop, pressed && styles.rowPressed]}
                >
                  <TokenAvatar
                    uri={opp.logoUri ?? opp.tokenLogoUri}
                    label={opp.tokenSymbol}
                    size={36}
                  />

                  <View style={styles.rowMeta}>
                    <AppText style={styles.rowTitle} numberOfLines={1}>
                      {opp.name}
                    </AppText>
                    <View style={styles.badgeRow}>
                      <View style={styles.typePill}>
                        <AppText style={styles.typePillText} numberOfLines={1}>
                          {formatMechanicsLabel(opp.mechanicsType)}
                        </AppText>
                      </View>
                      {tvlLabel ? (
                        <AppText style={styles.rowSubText} numberOfLines={1}>
                          {tvlLabel}
                        </AppText>
                      ) : null}
                      {opp.cooldownDays !== null && opp.cooldownDays > 0 ? (
                        <AppText style={styles.rowSubText} numberOfLines={1}>
                          · {opp.cooldownDays}d unlock
                        </AppText>
                      ) : null}
                    </View>
                  </View>

                  <View style={styles.rowRight}>
                    <AppText style={styles.apyText} numberOfLines={1}>
                      {opp.apyPct.toFixed(2)}%
                    </AppText>
                    <AppText style={styles.rateTypeText} numberOfLines={1}>
                      {opp.rateType}
                    </AppText>
                  </View>
                </Pressable>

                {isExpanded && opp.canEnter ? (
                  <View style={styles.enterPanel}>
                    <View style={styles.usdInputBox}>
                      {isUsdSupported ? (
                        <AppText style={styles.usdPrefix}>$</AppText>
                      ) : null}
                      <TextInput
                        value={usdInput}
                        onChangeText={(text) => setUsdInput(sanitizeUsdDecimalInput(text))}
                        keyboardType="decimal-pad"
                        placeholder={isUsdSupported ? '0.00' : `Amount (${opp.tokenSymbol})`}
                        placeholderTextColor="rgba(255, 255, 255, 0.32)"
                        accessibilityLabel={
                          isUsdSupported
                            ? `USD amount to ${ctaLabel}`
                            : `${opp.tokenSymbol} amount to ${ctaLabel}`
                        }
                        style={styles.amountInput}
                      />
                      <View style={styles.unitTag}>
                        <AppText style={styles.unitTagText}>
                          {isUsdSupported ? 'USD' : opp.tokenSymbol}
                        </AppText>
                      </View>
                    </View>

                    {isUsdSupported ? (
                      <View style={styles.conversionRow}>
                        <AppText style={styles.conversionPrimary} numberOfLines={1}>
                          {tokenUsdPrice === null
                            ? `Fetching live ${opp.tokenSymbol} price…`
                            : conversion !== null
                              ? `≈ ${conversion.displayAmount} ${opp.tokenSymbol}`
                              : `0 ${opp.tokenSymbol}`}
                        </AppText>
                        {tokenUsdPrice !== null && !isStable ? (
                          <AppText style={styles.conversionRate} numberOfLines={1}>
                            1 {opp.tokenSymbol} ≈ ${tokenUsdPrice.toFixed(2)}
                          </AppText>
                        ) : null}
                      </View>
                    ) : null}

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={ctaLabel}
                      accessibilityState={{ disabled: !canSubmit }}
                      disabled={!canSubmit}
                      onPress={() => {
                        if (!canSubmit) {
                          return;
                        }

                        const submitAmount = isUsdSupported
                          ? (conversion?.submitAmount ?? '')
                          : usdInput.trim();

                        if (submitAmount.length === 0) {
                          return;
                        }

                        onEnterYield?.({
                          yieldId: opp.id,
                          amount: submitAmount,
                          validatorAddress: opp.defaultValidatorAddress ?? null,
                        });
                      }}
                      style={({ pressed }) => [
                        styles.submitBtn,
                        !canSubmit && styles.submitBtnDisabled,
                        pressed && canSubmit && styles.submitBtnPressed,
                      ]}
                    >
                      <AppText style={styles.submitBtnText} numberOfLines={1}>
                        {ctaLabel}
                      </AppText>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <View style={styles.emptyBox}>
          <Ionicons name="layers-outline" size={20} color="rgba(255, 255, 255, 0.5)" />
          <AppText style={styles.emptyText}>No Solana yield opportunities matched that filter.</AppText>
        </View>
      )}
    </ChatCardSurface>
  );
});

export const YieldPositionsChatCard = memo(function YieldPositionsChatCard({
  card,
  onExitYield,
  onManageYield,
}: {
  readonly card: YieldPositionsCardData;
  readonly onExitYield?: (input: ExitYieldSubmitInput) => void;
  readonly onManageYield?: (input: ManageYieldSubmitInput) => void;
}) {
  const { formatPrice } = useCardCurrencyFormatters();

  const pills: Array<{ readonly label: string; readonly tone: 'neutral' | 'green' | 'amber' }> = [
    { label: `${card.positions.length} Positions`, tone: 'neutral' },
    { label: `Total: ${formatPrice(card.totalUsd)}`, tone: 'green' },
  ];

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
          {card.positions.map((pos, index) => {
            const status = formatBalanceTypeLabel(pos.balanceType);
            const canUnstake = pos.balanceType.toLowerCase() === 'active';

            return (
              <View
                key={`${pos.yieldId}-${pos.balanceType}-${pos.validatorAddress ?? index}`}
                style={styles.rowCard}
              >
                <View style={styles.rowTop}>
                  <TokenAvatar uri={pos.tokenLogoUri} label={pos.tokenSymbol} size={34} />

                  <View style={styles.rowMeta}>
                    <AppText style={styles.rowTitle} numberOfLines={1}>
                      {pos.yieldName}
                    </AppText>
                    <View style={styles.badgeRow}>
                      <View
                        style={[
                          styles.statusPill,
                          status.tone === 'green'
                            ? styles.statusGreenBg
                            : status.tone === 'amber'
                              ? styles.statusAmberBg
                              : styles.typePill,
                        ]}
                      >
                        <AppText
                          style={[
                            styles.statusPillText,
                            status.tone === 'green'
                              ? styles.apyText
                              : status.tone === 'amber'
                                ? styles.amberText
                                : styles.typePillText,
                          ]}
                        >
                          {status.label}
                        </AppText>
                      </View>
                      <AppText style={styles.rowSubText} numberOfLines={1}>
                        {pos.amount} {pos.tokenSymbol}
                      </AppText>
                    </View>
                    {pos.validatorName ? (
                      <AppText style={styles.validatorText} numberOfLines={1}>
                        Validator: {pos.validatorName}
                      </AppText>
                    ) : null}
                    {pos.availableDate ? (
                      <AppText style={styles.validatorText} numberOfLines={1}>
                        Unlock: {pos.availableDate.slice(0, 10)}
                      </AppText>
                    ) : null}
                  </View>

                  <View style={styles.rowRight}>
                    <AppText style={styles.valueText} numberOfLines={1}>
                      {pos.amountUsd !== null ? formatPrice(pos.amountUsd) : `${pos.amount} ${pos.tokenSymbol}`}
                    </AppText>
                    {pos.apyPct !== null ? (
                      <AppText style={styles.apySubText} numberOfLines={1}>
                        {pos.apyPct.toFixed(2)}% APY
                      </AppText>
                    ) : null}
                  </View>
                </View>

                {canUnstake || pos.pendingActions.length > 0 ? (
                  <View style={styles.actionRow}>
                    {pos.pendingActions.map((act) => (
                      <Pressable
                        key={`${act.type}-${act.passthrough.slice(0, 12)}`}
                        accessibilityRole="button"
                        onPress={() =>
                          onManageYield?.({
                            yieldId: pos.yieldId,
                            action: act.type,
                            passthrough: act.passthrough,
                            amount: act.amount,
                          })
                        }
                        style={({ pressed }) => [
                          styles.inlineActionBtn,
                          styles.inlineClaimBtn,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Ionicons name="checkmark-circle-outline" size={13} color="#30D158" />
                        <AppText style={styles.inlineClaimText}>
                          {formatPendingActionTitle(act.type, act.intent)}
                          {act.amount ? ` (${act.amount})` : ''}
                        </AppText>
                      </Pressable>
                    ))}

                    {canUnstake &&
                    (pos.yieldId.includes('marinade-staking') ||
                      pos.yieldId.includes('marinade-liquid')) ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                          onExitYield?.({
                            yieldId: pos.yieldId,
                            amount: pos.amount,
                            validatorAddress: pos.validatorAddress,
                            useInstantExecution: true,
                          })
                        }
                        style={({ pressed }) => [
                          styles.inlineActionBtn,
                          styles.inlineClaimBtn,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Ionicons name="flash-outline" size={13} color="#30D158" />
                        <AppText style={styles.inlineClaimText}>Instant Unstake</AppText>
                      </Pressable>
                    ) : null}

                    {canUnstake ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                          onExitYield?.({
                            yieldId: pos.yieldId,
                            amount: pos.amount,
                            validatorAddress: pos.validatorAddress,
                          })
                        }
                        style={({ pressed }) => [
                          styles.inlineActionBtn,
                          styles.inlineExitBtn,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Ionicons name="arrow-up-circle-outline" size={13} color="#FFFFFF" />
                        <AppText style={styles.inlineActionText}>Unstake</AppText>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <View style={styles.emptyBox}>
          <Ionicons name="leaf-outline" size={20} color="rgba(255, 255, 255, 0.5)" />
          <AppText style={styles.emptyText}>No active Solana staking or earn positions yet.</AppText>
        </View>
      )}
    </ChatCardSurface>
  );
});

const styles = StyleSheet.create({
  subtitleText: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontSize: 12,
    fontFamily: Fonts.regular,
    marginBottom: 8,
  },
  scrollList: {
    maxHeight: 330,
  },
  listContent: {
    gap: 8,
  },
  rowCard: {
    backgroundColor: '#252525',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: 10,
  },
  rowPressed: {
    opacity: 0.85,
  },
  rowMeta: {
    flex: 1,
    gap: 3,
  },
  rowTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: Fonts.semibold,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  typePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  typePillText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 10,
    fontFamily: Fonts.semibold,
  },
  statusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusGreenBg: {
    backgroundColor: 'rgba(48, 209, 88, 0.18)',
  },
  statusAmberBg: {
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
  },
  statusPillText: {
    fontSize: 10,
    fontFamily: Fonts.semibold,
  },
  rowSubText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 11,
    fontFamily: Fonts.medium,
  },
  validatorText: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontSize: 11,
    fontFamily: Fonts.regular,
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  apyText: {
    color: '#30D158',
    fontSize: 14,
    fontFamily: Fonts.bold,
  },
  apySubText: {
    color: '#30D158',
    fontSize: 11,
    fontFamily: Fonts.semibold,
  },
  amberText: {
    color: '#FBBF24',
    fontSize: 10,
    fontFamily: Fonts.semibold,
  },
  rateTypeText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 10,
    fontFamily: Fonts.medium,
  },
  valueText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: Fonts.semibold,
  },
  enterPanel: {
    gap: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  usdInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  usdPrefix: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontSize: 16,
    fontFamily: Fonts.semibold,
  },
  amountInput: {
    flex: 1,
    minHeight: 44,
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: Fonts.semibold,
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  unitTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  unitTagText: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 11,
    fontFamily: Fonts.semibold,
    letterSpacing: 0.3,
  },
  conversionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    gap: 8,
  },
  conversionPrimary: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 12,
    fontFamily: Fonts.medium,
    fontVariant: ['tabular-nums'],
  },
  conversionRate: {
    color: 'rgba(255, 255, 255, 0.42)',
    fontSize: 11,
    fontFamily: Fonts.regular,
    fontVariant: ['tabular-nums'],
  },
  submitBtn: {
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    backgroundColor: '#FF4245',
  },
  submitBtnDisabled: {
    opacity: 0.42,
  },
  submitBtnPressed: {
    transform: [{ scale: 0.96 }],
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: Fonts.semibold,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 4,
  },
  inlineActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  inlineClaimBtn: {
    backgroundColor: 'rgba(48, 209, 88, 0.18)',
  },
  inlineExitBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  inlineClaimText: {
    color: '#30D158',
    fontSize: 12,
    fontFamily: Fonts.semibold,
  },
  inlineActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: Fonts.semibold,
  },
  pressed: {
    opacity: 0.72,
  },
  emptyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#252525',
  },
  emptyText: {
    color: 'rgba(255, 255, 255, 0.65)',
    fontSize: 12,
    fontFamily: Fonts.regular,
    flex: 1,
  },
});
