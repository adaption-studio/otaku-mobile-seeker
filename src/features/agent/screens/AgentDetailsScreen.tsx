import { LegendList } from '@legendapp/list/react-native';
import { memo, useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { TabContentFade } from '@/design/components/TabContentFade';
import { TokenListSkeleton } from '@/design/components/TokenListSkeleton';
import { useSafeRouter } from '@/shared/hooks/useSafeRouter';
import { AgentActionButtons } from '../components/AgentActionButtons';
import { AgentActivityRow } from '../components/AgentActivityRow';
import { AgentAssetRow } from '../components/AgentAssetRow';
import { AgentDetailsHeader } from '../components/AgentDetailsHeader';
import { AgentHeroBalance } from '../components/AgentHeroBalance';
import { AgentTabs } from '../components/AgentTabs';
import { AgentWaveChart } from '../components/AgentWaveChart';
import { DeleteAgentModal } from '../components/DeleteAgentModal';
import type {
  AgentActivityItem,
  AgentTokenHolding,
} from '../domain/agentTypes';
import { useAgentDetails } from '../hooks/useAgentDetails';

type AgentDetailsScreenProps = {
  agentId?: string;
};

export const AgentDetailsScreen = memo(function AgentDetailsScreen({
  agentId,
}: AgentDetailsScreenProps) {
  const router = useSafeRouter();
  const insets = useSafeAreaInsets();

  const {
    agent,
    activeTab,
    setActiveTab,
    isLoading,
    fundAgent,
    withdrawAgent,
    isDeleteModalVisible,
    openDeleteModal,
    closeDeleteModal,
    confirmDelete,
  } = useAgentDetails(agentId);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      // SAFETY: Expo Router dynamic typegen tab route
      router.replace('/(app)/(tabs)/agent' as any);
    }
  }, [router]);

  const handleConfirmDelete = useCallback(() => {
    void confirmDelete().then(() => handleBack());
  }, [confirmDelete, handleBack]);

  const handlePressThought = useCallback(() => {
    // SAFETY: Expo Router dynamic typegen route with search params
    router.push({
      pathname: '/(app)/agent/thought',
      params: {
        agentId: agent.id,
        agentName: agent.name,
      },
    } as any);
  }, [router, agent.id, agent.name]);

  const renderHeader = useCallback(
    () => (
      <View style={styles.headerSection}>
        {/* Agent Balance & 24h Gain (Figma node 447:2494) */}
        <AgentHeroBalance
          balanceUsd={agent.balanceUsd}
          change24hUsd={agent.change24hUsd}
          change24hPercent={agent.change24hPercent}
          onPressThought={handlePressThought}
        />

        {/* Wave Line Chart (Figma node 447:2497) */}
        <AgentWaveChart data={agent.balanceHistory} />

        {/* Action Buttons: Fund, Withdraw, Delete (Figma nodes 447:2584, 447:2590, 447:2596) */}
        <AgentActionButtons
          onFund={fundAgent}
          onWithdraw={withdrawAgent}
          onDelete={openDeleteModal}
        />

        {/* Category Tabs: Assets | Activity (Figma node 447:2602) */}
        <AgentTabs activeTab={activeTab} onSelectTab={setActiveTab} />
      </View>
    ),
    [
      agent.balanceUsd,
      agent.change24hUsd,
      agent.change24hPercent,
      agent.balanceHistory,
      handlePressThought,
      fundAgent,
      withdrawAgent,
      openDeleteModal,
      activeTab,
      setActiveTab,
    ],
  );

  const renderAssetItem = useCallback(
    ({ item }: { item: AgentTokenHolding }) => <AgentAssetRow item={item} />,
    [],
  );

  const renderActivityItem = useCallback(
    ({ item }: { item: AgentActivityItem }) => <AgentActivityRow item={item} />,
    [],
  );

  const assetKeyExtractor = useCallback((item: AgentTokenHolding) => item.id, []);
  const activityKeyExtractor = useCallback((item: AgentActivityItem) => item.id, []);

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Top Header: Back Button & Agent Status Pill (Figma nodes 447:2568, 447:2563) */}
      <AgentDetailsHeader
        name={agent.name}
        status={agent.status}
        onBack={handleBack}
      />

      {/* High-performance List Container */}
      <View style={styles.listContainer}>
        {activeTab === 'assets' ? (
          <LegendList
            key="agent-detail:assets"
            data={agent.holdings}
            keyExtractor={assetKeyExtractor}
            renderItem={renderAssetItem}
            recycleItems={true}
            estimatedItemSize={64}
            ListHeaderComponent={renderHeader}
            ListEmptyComponent={isLoading ? <TokenListSkeleton rows={4} /> : null}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Math.max(insets.bottom, 24) },
            ]}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <TabContentFade key="agent-detail:activity" style={styles.listContainer}>
            <LegendList
              key="agent-detail-list:activity"
              data={agent.activities}
              keyExtractor={activityKeyExtractor}
              renderItem={renderActivityItem}
              recycleItems={true}
              estimatedItemSize={64}
              ListHeaderComponent={renderHeader}
              ListEmptyComponent={isLoading ? <TokenListSkeleton rows={4} /> : null}
              contentContainerStyle={[
                styles.listContent,
                { paddingBottom: Math.max(insets.bottom, 24) },
              ]}
              showsVerticalScrollIndicator={false}
            />
          </TabContentFade>
        )}
      </View>

      {/* Delete Agent Modal */}
      <DeleteAgentModal
        visible={isDeleteModalVisible}
        agentName={agent.name}
        onCancel={closeDeleteModal}
        onConfirmDelete={handleConfirmDelete}
      />
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  headerSection: {
    paddingBottom: 4,
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
  },
});
