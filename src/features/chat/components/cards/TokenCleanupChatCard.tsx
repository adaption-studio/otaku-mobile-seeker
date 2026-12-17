import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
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
} from './CardPrimitives';

type TokenCleanupCardData = Extract<OtakuCard, { type: 'token_cleanup' }>;

type TokenCleanupAccountItem = TokenCleanupCardData['accounts'][number];

type FilterTab = 'all' | 'empty' | 'burnable';

export type TokenCleanupSubmitSelection = {
  readonly mode: 'close_empty' | 'burn_and_close';
  readonly tokenAccounts: readonly string[];
};

const FILTER_TABS: readonly FilterTab[] = ['all', 'empty', 'burnable'];

function formatTokenQty(balanceUi: number, ticker: string): string {
  if (balanceUi <= 0) {
    return `0 ${ticker}`;
  }

  const formatted =
    balanceUi >= 1000
      ? balanceUi.toLocaleString('en-US', { maximumFractionDigits: 2 })
      : balanceUi >= 1
        ? balanceUi.toLocaleString('en-US', { maximumFractionDigits: 4 })
        : balanceUi.toPrecision(3);

  return `${formatted} ${ticker}`;
}

function sameAddressSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }

  const setA = new Set(a);

  for (const addr of b) {
    if (!setA.has(addr)) {
      return false;
    }
  }

  return true;
}

function canSelectAccount(item: TokenCleanupAccountItem): boolean {
  if (item.isFrozen) {
    return false;
  }

  if (!item.isEmpty && !item.canBurn) {
    return false;
  }

  return item.ineligibleReason === null;
}

export const TokenCleanupChatCard = memo(function TokenCleanupChatCard({
  card,
  onPrepareCleanup,
  onReviewCleanup,
}: {
  card: TokenCleanupCardData;
  onPrepareCleanup?: (selection: TokenCleanupSubmitSelection) => void;
  onReviewCleanup?: () => void;
}) {
  const initialFilter: FilterTab =
    card.mode === 'close_empty'
      ? 'empty'
      : card.mode === 'burn_and_close'
        ? 'burnable'
        : 'all';

  const [filterTab, setFilterTab] = useState<FilterTab>(initialFilter);
  const [selectedAccounts, setSelectedAccounts] = useState<readonly string[]>(card.selectedAccounts);

  useEffect(() => {
    setSelectedAccounts(card.selectedAccounts);
  }, [card.selectedAccounts]);

  const selectedSet = useMemo(() => new Set(selectedAccounts), [selectedAccounts]);

  const visibleAccounts = useMemo(() => {
    const out: TokenCleanupAccountItem[] = [];

    for (const item of card.accounts) {
      if (filterTab === 'empty' && !item.isEmpty) {
        continue;
      }

      if (filterTab === 'burnable' && item.isEmpty) {
        continue;
      }

      out.push(item);
    }

    return out;
  }, [card.accounts, filterTab]);

  const toggleAccount = useCallback((tokenAccount: string) => {
    setSelectedAccounts((prev) => {
      if (prev.includes(tokenAccount)) {
        return prev.filter((addr) => addr !== tokenAccount);
      }

      if (prev.length >= 48) {
        return prev;
      }

      return [...prev, tokenAccount];
    });
  }, []);

  const handleSelectEmptyToggle = useCallback(() => {
    const selectableEmpty: string[] = [];

    for (const acct of card.accounts) {
      if (acct.isEmpty && canSelectAccount(acct)) {
        selectableEmpty.push(acct.tokenAccount);
      }
    }

    if (selectableEmpty.length > 0 && sameAddressSet(selectedAccounts, selectableEmpty)) {
      setSelectedAccounts([]);

      return;
    }

    if (selectableEmpty.length > 0) {
      setSelectedAccounts(selectableEmpty);

      return;
    }

    setSelectedAccounts([]);
  }, [card.accounts, selectedAccounts]);

  const selectionSummary = useMemo(() => {
    let count = 0;
    let reclaimSol = 0;
    let burnCount = 0;

    for (const acct of card.accounts) {
      if (selectedSet.has(acct.tokenAccount)) {
        count += 1;
        reclaimSol += acct.rentSol;

        if (!acct.isEmpty) {
          burnCount += 1;
        }
      }
    }

    return {
      count,
      reclaimSol,
      hasNonZeroSelected: burnCount > 0,
      burnCount,
    };
  }, [card.accounts, selectedSet]);

  const hasSelectableEmpty = useMemo(
    () => card.accounts.some((acct) => acct.isEmpty && canSelectAccount(acct)),
    [card.accounts],
  );

  const selectionUnchangedSinceReady =
    card.status === 'ready' && sameAddressSet(selectedAccounts, card.selectedAccounts);

  const cleanupMode: 'close_empty' | 'burn_and_close' = selectionSummary.hasNonZeroSelected
    ? 'burn_and_close'
    : 'close_empty';

  return (
    <ChatCardSurface>
      <WebCardHeader
        title={card.title}
        pills={[
          { label: `+${card.totalReclaimableSol.toFixed(4)} SOL Reclaimable`, tone: 'green' },
          {
            label:
              card.status === 'ready'
                ? 'Ready'
                : `${card.emptyAccountCount} Empty · ${card.burnableAccountCount} Burnable`,
            tone: card.status === 'ready' ? 'amber' : 'neutral',
          },
        ]}
      />

      <View style={styles.filterRow}>
        {FILTER_TABS.map((tab) => {
          const active = filterTab === tab;

          const label =
            tab === 'all'
              ? `All (${card.accounts.length})`
              : tab === 'empty'
                ? `Empty (${card.emptyAccountCount})`
                : `Burnable (${card.burnableAccountCount})`;

          return (
            <Pressable
              key={tab}
              onPress={() => setFilterTab(tab)}
              style={({ pressed }) => [
                styles.filterChip,
                active && styles.filterChipActive,
                pressed && styles.pressed,
              ]}
            >
              <AppText style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {label}
              </AppText>
            </Pressable>
          );
        })}

        {card.accounts.length > 0 ? (
          <Pressable
            onPress={handleSelectEmptyToggle}
            style={({ pressed }) => [styles.quickToggleBtn, pressed && styles.pressed]}
          >
            <AppText style={styles.quickToggleText}>
              {hasSelectableEmpty && selectedAccounts.length === 0
                ? 'Select Empty'
                : selectedAccounts.length > 0
                  ? 'Clear'
                  : 'All Empty'}
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {visibleAccounts.length > 0 ? (
        <ScrollView
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          style={styles.listScroll}
          contentContainerStyle={styles.listContent}
        >
          {visibleAccounts.map((item) => {
            const selectable = canSelectAccount(item);
            const selected = selectedSet.has(item.tokenAccount);
            const isBurnRow = !item.isEmpty;

            const subtitle = item.isEmpty
              ? `Empty account · +${item.rentSol.toFixed(5)} SOL`
              : `${formatTokenQty(item.balanceUi, item.ticker)}${
                  item.usdValue !== null && item.usdValue > 0
                    ? ` ($${item.usdValue.toFixed(2)})`
                    : ''
                } · +${item.rentSol.toFixed(5)} SOL`;

            return (
              <Pressable
                key={item.tokenAccount}
                disabled={!selectable}
                onPress={() => toggleAccount(item.tokenAccount)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected, disabled: !selectable }}
                style={({ pressed }) => [
                  styles.accountRow,
                  selected && (isBurnRow ? styles.accountRowSelectedBurn : styles.accountRowSelectedSafe),
                  !selectable && styles.accountRowDisabled,
                  pressed && selectable && styles.pressed,
                ]}
              >
                <TokenAvatar uri={item.logoUrl} label={item.ticker} size={36} />

                <View style={styles.accountInfo}>
                  <View style={styles.titleRow}>
                    <AppText style={styles.accountName} numberOfLines={1}>
                      {item.name}
                    </AppText>
                    {item.tokenProgram === 'token_2022' ? (
                      <View style={styles.tagBadge}>
                        <AppText style={styles.tagBadgeText}>T22</AppText>
                      </View>
                    ) : null}
                    {item.isFrozen ? (
                      <View style={[styles.tagBadge, styles.tagBadgeWarn]}>
                        <AppText style={styles.tagBadgeWarnText}>Frozen</AppText>
                      </View>
                    ) : null}
                  </View>

                  <AppText style={styles.accountSubtitle} numberOfLines={1}>
                    {subtitle}
                  </AppText>

                  {item.ineligibleReason !== null ? (
                    <AppText style={styles.ineligibleText} numberOfLines={1}>
                      {item.ineligibleReason}
                    </AppText>
                  ) : null}
                </View>

                <View style={styles.checkWrap}>
                  {!selectable ? (
                    <Ionicons name="lock-closed-outline" size={16} color="#71717A" />
                  ) : selected ? (
                    <Ionicons
                      name={isBurnRow ? 'flame' : 'checkmark-circle'}
                      size={21}
                      color={isBurnRow ? '#FF4245' : '#27C840'}
                    />
                  ) : (
                    <Ionicons name="ellipse-outline" size={21} color="#52525B" />
                  )}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        <View style={styles.emptyBox}>
          <AppText style={styles.emptyText}>
            No {filterTab === 'all' ? '' : `${filterTab} `}token accounts found in this wallet.
          </AppText>
        </View>
      )}

      <View style={styles.statsRow}>
        <StatPill
          label="Selected"
          value={`${selectionSummary.count} ${selectionSummary.count === 1 ? 'acct' : 'accts'}`}
        />
        <StatPill
          label="Est. Reclaim"
          value={`+${selectionSummary.reclaimSol.toFixed(5)} SOL`}
        />
        <StatPill
          label="Action"
          value={selectionSummary.hasNonZeroSelected ? 'Burn + Close' : 'Close Only'}
        />
      </View>

      {selectionSummary.hasNonZeroSelected ? (
        <View style={styles.burnWarning}>
          <Ionicons name="warning-outline" size={15} color="#FF4245" />
          <AppText style={styles.burnWarningText}>
            Burning permanently destroys {selectionSummary.burnCount}{' '}
            {selectionSummary.burnCount === 1 ? 'token balance' : 'token balances'}.
          </AppText>
        </View>
      ) : null}

      {selectionUnchangedSinceReady && onReviewCleanup ? (
        <PrimaryCardButton
          label="Review & Approve Reclaim"
          tone="green"
          icon="shield-checkmark-outline"
          onPress={onReviewCleanup}
        />
      ) : selectionSummary.count === 0 ? (
        <PrimaryCardButton
          label="Select Accounts Above"
          tone="neutral"
          icon="checkmark-done-outline"
          onPress={() => {
            if (hasSelectableEmpty) {
              handleSelectEmptyToggle();
            }
          }}
        />
      ) : onPrepareCleanup ? (
        <PrimaryCardButton
          label={
            selectionSummary.hasNonZeroSelected
              ? `Burn & Reclaim +${selectionSummary.reclaimSol.toFixed(4)} SOL (${selectionSummary.count})`
              : `Reclaim +${selectionSummary.reclaimSol.toFixed(4)} SOL (${selectionSummary.count})`
          }
          tone={selectionSummary.hasNonZeroSelected ? 'red' : 'green'}
          icon={selectionSummary.hasNonZeroSelected ? 'flame-outline' : 'sparkles-outline'}
          onPress={() => {
            onPrepareCleanup({
              mode: cleanupMode,
              tokenAccounts: selectedAccounts,
            });
          }}
        />
      ) : null}
    </ChatCardSurface>
  );
});

const styles = StyleSheet.create({
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#333333',
  },
  filterChipActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  filterChipText: {
    fontFamily: Fonts.semibold,
    fontSize: 11.5,
    color: '#A1A1AA',
  },
  filterChipTextActive: {
    color: '#111111',
  },
  quickToggleBtn: {
    marginLeft: 'auto',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#252525',
  },
  quickToggleText: {
    fontFamily: Fonts.semibold,
    fontSize: 11.5,
    color: '#E4E4E7',
  },
  listScroll: {
    maxHeight: 256,
  },
  listContent: {
    gap: 8,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#252525',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  accountRowSelectedSafe: {
    borderColor: 'rgba(39, 200, 64, 0.45)',
  },
  accountRowSelectedBurn: {
    borderColor: 'rgba(255, 66, 69, 0.48)',
  },
  accountRowDisabled: {
    opacity: 0.55,
  },
  accountInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  accountName: {
    fontFamily: Fonts.semibold,
    fontSize: 13.5,
    color: '#FFFFFF',
    flexShrink: 1,
  },
  tagBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  tagBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: 10,
    color: '#D4D4D8',
  },
  tagBadgeWarn: {
    backgroundColor: 'rgba(254, 188, 47, 0.16)',
  },
  tagBadgeWarnText: {
    fontFamily: Fonts.medium,
    fontSize: 10,
    color: '#FEBC2F',
  },
  accountSubtitle: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#A1A1AA',
  },
  ineligibleText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: '#FEBC2F',
  },
  checkWrap: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    backgroundColor: '#252525',
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: Fonts.medium,
    fontSize: 12.5,
    color: '#A1A1AA',
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  burnWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(255, 66, 69, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 66, 69, 0.35)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  burnWarningText: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#FCA5A5',
  },
  pressed: {
    opacity: 0.8,
  },
});
