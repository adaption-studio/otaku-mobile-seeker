import { LegendList } from "@legendapp/list/react-native";
import { useCallback, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppScreen } from "@/design/components/AppScreen";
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

export function PortfolioScreen() {
  const insets = useSafeAreaInsets();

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
    void copyWalletAddress();
  }, [copyWalletAddress]);

  const handleSend = useCallback(() => {}, []);

  const handleSwap = useCallback(() => {}, []);

  const handlePressToken = useCallback((_token: TokenItem) => {}, []);

  const handlePressCollectible = useCallback(
    (_collectible: CollectibleItem) => {},
    [],
  );

  const handlePressHistory = useCallback(() => {}, []);

  const tokenKeyExtractor = useCallback((item: TokenItem) => item.id, []);

  const collectibleKeyExtractor = useCallback(
    (item: CollectibleItem) => item.id,
    [],
  );

  // List header includes: Top header, Balance card, Action buttons, Promo banner, and Sub-tabs.
  // It scrolls naturally with the list content so nothing scrolls under a fixed banner.
  const renderHeader = useMemo(
    () => (
      <View style={styles.headerContainer}>
        <PortfolioHeader
          summary={summary}
          onCopyAddress={copyWalletAddress}
          onPressHistory={handlePressHistory}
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
      handleReceive,
      handleSend,
      handleSwap,
      promoBanner,
      dismissPromoBanner,
      activeTab,
      setActiveTab,
    ],
  );

  const renderTokenItem = useCallback(
    ({ item }: { item: TokenItem }) => (
      <TokenListItem token={item} onPress={handlePressToken} />
    ),
    [handlePressToken],
  );

  const renderCollectibleItem = useCallback(
    ({ item }: { item: CollectibleItem }) => (
      <CollectibleGridItem item={item} onPress={handlePressCollectible} />
    ),
    [handlePressCollectible],
  );

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Tokens List: scrolls as one continuous page with the header */}
      <View
        style={[
          styles.listWrapper,
          activeTab !== "tokens" && styles.hiddenList,
        ]}
      >
        <LegendList
          data={tokens}
          renderItem={renderTokenItem}
          keyExtractor={tokenKeyExtractor}
          estimatedItemSize={64}
          recycleItems={true}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      </View>

      {/* Collectibles Grid: scrolls as one continuous page with the header */}
      <View
        style={[
          styles.listWrapper,
          activeTab !== "collectibles" && styles.hiddenList,
        ]}
      >
        <LegendList
          data={collectibles}
          renderItem={renderCollectibleItem}
          keyExtractor={collectibleKeyExtractor}
          estimatedItemSize={210}
          numColumns={2}
          columnWrapperStyle={styles.columnWrapper}
          recycleItems={true}
          ListHeaderComponent={renderHeader}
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
  hiddenList: {
    display: "none",
  },
  headerContainer: {
    paddingBottom: 4,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 110,
  },
  columnWrapper: {
    gap: 12,
  },
});
