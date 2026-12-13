import { LegendList } from "@legendapp/list/react-native";
import { useRouter } from "expo-router";
import { useCallback, useMemo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppScreen } from "@/design/components/AppScreen";
import { AppText } from "@/design/components/AppText";
import { palette } from "@/design/foundations/colors";
import { Fonts } from "@/design/foundations/fonts";
import { CollectibleGridItem } from "@/features/portfolio/components/CollectibleGridItem";
import { PortfolioActions } from "@/features/portfolio/components/PortfolioActions";
import { PortfolioBalanceCard } from "@/features/portfolio/components/PortfolioBalanceCard";
import { PortfolioHeader } from "@/features/portfolio/components/PortfolioHeader";
import { PortfolioPromoBanner } from "@/features/portfolio/components/PortfolioPromoBanner";
import { PortfolioSubTabs } from "@/features/portfolio/components/PortfolioSubTabs";
import { TokenListItem } from "@/features/portfolio/components/TokenListItem";
import type {
  CollectibleItem,
  TokenItem,
} from "@/features/portfolio/domain/portfolioTypes";
import { usePortfolio } from "@/features/portfolio/hooks/usePortfolio";
import { useNotification } from "@/shared/providers/NotificationProvider";

type CollectibleRow = {
  id: string;
  left: CollectibleItem;
  right?: CollectibleItem;
};

export function PortfolioScreen() {
  const router = useRouter();
  const { showError } = useNotification();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const cardSize = Math.floor((windowWidth - 32 - 12) / 2);

  const {
    summary,
    activeTab,
    setActiveTab,
    tokens,
    collectibles,
    promoBanner,
    dismissPromoBanner,
    copyWalletAddress,
  } = usePortfolio();

  const handleReceive = useCallback(() => {
    if (!summary.walletAddress) {
      showError(
        'Wallet Unavailable',
        'No active wallet address found. Please initialize or unlock your wallet.'
      );

      return;
    }

    // SAFETY: Expo Router typegen will register receive route
    router.push({
      pathname: "/(app)/receive",
      params: { walletAddress: summary.walletAddress },
    } as any);
  }, [router, showError, summary.walletAddress]);

  const handleSend = useCallback(() => {
    // SAFETY: Expo Router typegen will register send route
    router.push("/(app)/send" as any);
  }, [router]);

  const handleSwap = useCallback(() => {
    // SAFETY: Expo Router typegen will register swap route
    router.push("/(app)/swap" as any);
  }, [router]);

  const handlePressToken = useCallback(
    (token: TokenItem) => {
      router.push({ pathname: "/token/[id]", params: { id: token.id } });
    },
    [router],
  );

  const handlePressCollectible = useCallback(
    (_collectible: CollectibleItem) => {},
    [],
  );

  const handlePressHistory = useCallback(() => {
    // SAFETY: Expo Router typegen will register the history route
    router.push('/(app)/history' as never);
  }, [router]);

  const handlePressScan = useCallback(() => {
    // SAFETY: Expo Router typegen will register the dapp/scan route
    router.push('/dapp/scan' as never);
  }, [router]);

  // Chunk collectibles into 2-column rows for LegendList virtualization
  const collectibleRows = useMemo<CollectibleRow[]>(() => {
    const rows: CollectibleRow[] = [];

    for (let i = 0; i < collectibles.length; i += 2) {
      const left = collectibles[i];
      const right = collectibles[i + 1];

      if (left) {
        rows.push({
          id: left.id,
          left,
          right,
        });
      }
    }

    return rows;
  }, [collectibles]);

  // List header includes: Top header, Balance card, Action buttons, Promo banner, and Sub-tabs.
  // Kept permanently mounted across tab switches to prevent page re-render/flicker.
  const renderHeader = useMemo(
    () => (
      <View style={styles.headerContainer}>
        <PortfolioHeader
          summary={summary}
          onCopyAddress={copyWalletAddress}
          onPressHistory={handlePressHistory}
          onPressScan={handlePressScan}
        />

        <PortfolioBalanceCard summary={summary} />

        <PortfolioActions
          onReceive={handleReceive}
          onSend={handleSend}
          onSwap={handleSwap}
        />

        {promoBanner !== null ? (
          <PortfolioPromoBanner
            banner={promoBanner}
            onDismiss={dismissPromoBanner}
          />
        ) : null}

        <PortfolioSubTabs activeTab={activeTab} onSelectTab={setActiveTab} />
      </View>
    ),
    [
      summary,
      copyWalletAddress,
      handlePressHistory,
      handlePressScan,
      handleReceive,
      handleSend,
      handleSwap,
      promoBanner,
      dismissPromoBanner,
      activeTab,
      setActiveTab,
    ],
  );

  const listData: (TokenItem | CollectibleRow)[] =
    activeTab === "tokens" ? tokens : collectibleRows;

  const renderItem = useCallback(
    ({ item }: { item: TokenItem | CollectibleRow }) => {
      if ("left" in item) {
        return (
          <View style={styles.columnWrapper}>
            <CollectibleGridItem
              item={item.left}
              onPress={handlePressCollectible}
            />
            {item.right ? (
              <CollectibleGridItem
                item={item.right}
                onPress={handlePressCollectible}
              />
            ) : (
              <View
                style={[
                  styles.emptySlot,
                  { width: cardSize, height: cardSize },
                ]}
              />
            )}
          </View>
        );
      }

      return <TokenListItem token={item} onPress={handlePressToken} />;
    },
    [cardSize, handlePressCollectible, handlePressToken],
  );

  const keyExtractor = useCallback(
    (item: TokenItem | CollectibleRow) => item.id,
    [],
  );

  const renderEmpty = useCallback(
    () => (
      <View style={styles.emptyState}>
        <AppText style={styles.emptyTitle}>
          {activeTab === "collectibles" ? "No collectibles found" : "No tokens found"}
        </AppText>
        <AppText style={styles.emptySubtitle}>
          {activeTab === "collectibles"
            ? "NFTs and collectibles you own will appear here."
            : "Tokens you own will appear here."}
        </AppText>
      </View>
    ),
    [activeTab],
  );

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.listWrapper}>
        <LegendList
          style={styles.list}
          data={listData}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          estimatedItemSize={activeTab === "tokens" ? 64 : cardSize + 12}
          recycleItems={false}
          ListHeaderComponent={renderHeader}
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#1A1A1A",
  },
  listWrapper: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  headerContainer: {
    paddingBottom: 4,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 110,
  },
  columnWrapper: {
    flexDirection: "row",
    gap: 12,
  },
  emptySlot: {
    marginBottom: 12,
  },
  emptyState: {
    paddingTop: 48,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: {
    color: palette.white,
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
  },
  emptySubtitle: {
    color: "rgba(255, 255, 255, 0.40)",
    fontFamily: Fonts.regular,
    fontSize: 13,
    textAlign: "center",
    paddingHorizontal: 32,
  },
});
