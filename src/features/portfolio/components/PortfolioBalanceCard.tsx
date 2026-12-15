import { memo, useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppSquircle } from "@/design/components/AppSquircle";
import { AppText } from "@/design/components/AppText";
import { palette } from "@/design/foundations/colors";
import { Fonts } from "@/design/foundations/fonts";
import { PortfolioBalanceChart } from "@/features/portfolio/components/PortfolioBalanceChart";
import { formatPercentChange } from "@/features/portfolio/domain/formatters";
import type { PortfolioSummary } from "@/features/portfolio/domain/portfolioTypes";
import { useCurrency } from "@/shared/hooks/useCurrency";

type PortfolioBalanceCardProps = {
  summary: PortfolioSummary;
};

const DEFAULT_CHART_DATA = [
  260.0, 256.0, 257.0, 262.0, 258.0, 255.0, 259.0, 256.0, 258.0, 253.0,
  270.0, 263.0, 274.0, 250.0, 270.3,
];

export const PortfolioBalanceCard = memo(function PortfolioBalanceCard({
  summary,
}: PortfolioBalanceCardProps) {
  const { formatAmount } = useCurrency();
  const [scrubbedBalance, setScrubbedBalance] = useState<number | null>(null);

  const chartData = summary.balanceHistory ?? DEFAULT_CHART_DATA;
  const displayedBalance = scrubbedBalance ?? summary.totalBalanceUsd;

  const startVal = chartData[0] || summary.totalBalanceUsd;

  const displayedPercent =
    scrubbedBalance !== null
      ? ((scrubbedBalance - startVal) / startVal) * 100
      : summary.changePercent;

  const isPositive = displayedPercent >= 0;
  const changeColor = isPositive ? "#27C840" : "#FF4B4B";

  const handleScrub = useCallback((val: number) => {
    setScrubbedBalance(val);
  }, []);

  const handleScrubEnd = useCallback(() => {
    setScrubbedBalance(null);
  }, []);

  return (
    <AppSquircle
      borderRadius={30}
      borderSmoothing={1}
      backgroundColor="#202020"
      borderWidth={1}
      borderColor="rgba(255, 255, 255, 0.04)"
      style={styles.card}
    >
      {/* Top row: Balance and Percent Change */}
      <View style={styles.topRow}>
        <AppText style={styles.balanceText} numberOfLines={1}>
          {formatAmount(displayedBalance)}
        </AppText>
        <AppText style={[styles.changeBadge, { color: changeColor }]}>
          {formatPercentChange(displayedPercent)}
        </AppText>
      </View>

      {/* Center: Dynamic Skia Balance Chart */}
      <View style={styles.chartContainer}>
        <PortfolioBalanceChart
          data={chartData}
          color="rgba(255, 255, 255, 0.40)"
          strokeWidth={2.2}
          onScrub={handleScrub}
          onScrubEnd={handleScrubEnd}
        />
      </View>

      {/* Bottom indicator badge (Figma node 442:1391) */}
      <View style={[styles.indicatorBadge, { backgroundColor: changeColor }]} />
    </AppSquircle>
  );
});

const styles = StyleSheet.create({
  card: {
    width: "100%",
    height: 164,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 16,
    justifyContent: "space-between",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  balanceText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 42,
    lineHeight: 50,
    color: palette.white,
    letterSpacing: -0.5,
  },
  changeBadge: {
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    lineHeight: 18,
  },
  chartContainer: {
    height: 36,
    justifyContent: "center",
    width: "100%",
    alignSelf: "stretch",
  },
  indicatorBadge: {
    width: 31,
    height: 5,
    borderRadius: 3,
  },
});
