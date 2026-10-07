import { LegendList } from "@legendapp/list/react-native";
import { useCallback, useMemo } from "react";
import { StyleSheet, View } from "react-native";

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
import { useNotification } from "@/shared/providers/NotificationProvider";

export function PortfolioScreen() {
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

  const { showSuccess } = useNotification();

  const handlePressHistory = useCallback(() => {
    showSuccess("History", "Transaction history will appear here.");
  }, [showSuccess]);

  const handleReceive = useCallback(() => {
    copyWalletAddress();
  }, [copyWalletAddress]);

  const handleSend = useCallback(() => {
    showSuccess("Send", "Select a recipient and amount.");
  }, [showSuccess]);

  const handleSwap = useCallback(() => {
    showSuccess("Swap", "Jupiter instant swap route.");
  }, [showSuccess]);

  const handlePressToken = useCallback(
    (token: TokenItem) => {
      showSuccess(token.name, `${token.ticker} details & chart.`);
    },
    [showSuccess],
  );

  const handlePressCollectible = useCallback(
    (collectible: CollectibleItem) => {
      showSuccess(collectible.name, `${collectible.collection}`);
    },
    [showSuccess],
  );

  // List header includes: Top header, Balance card, Action buttons, Promo banner, and Sub-tabs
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

  const tokenKeyExtractor = useCallback((item: TokenItem) => item.id, []);

  const collectibleKeyExtractor = useCallback(
    (item: CollectibleItem) => item.id,
    [],
  );

  return (
    <AppScreen edges={["top"]} style={styles.screen}>
      {activeTab === "tokens" ? (
        <LegendList
          key="tokens-list"
          data={tokens}
          renderItem={renderTokenItem}
          keyExtractor={tokenKeyExtractor}
          estimatedItemSize={64}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <LegendList
          key="collectibles-list"
          data={collectibles}
          renderItem={renderCollectibleItem}
          keyExtractor={collectibleKeyExtractor}
          estimatedItemSize={210}
          numColumns={2}
          columnWrapperStyle={styles.columnWrapper}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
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
