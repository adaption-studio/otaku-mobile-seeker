import { useRouter } from 'expo-router';
import { memo, useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';
import { SwapHeader } from '../components/SwapHeader';
import { SwapSwitchButton } from '../components/SwapSwitchButton';
import { TokenAmountCard } from '../components/TokenAmountCard';
import { TokenPickerModal } from '../components/TokenPickerModal';
import type { SwapInitialParams } from '../domain/swapTypes';
import { useSwapScreen } from '../hooks/useSwapScreen';

interface SwapScreenProps {
  initialTokenTicker?: string;
  initialParams?: SwapInitialParams;
}

export const SwapScreen = memo(function SwapScreen({
  initialTokenTicker,
  initialParams,
}: SwapScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const resolvedParams = useMemo<SwapInitialParams | undefined>(() => {
    if (initialParams !== undefined) {
      return initialParams;
    }

    return initialTokenTicker !== undefined ? { inputToken: initialTokenTicker } : undefined;
  }, [initialParams, initialTokenTicker]);

  const {
    availableTokens,
    inputToken,
    outputToken,
    inputAmount,
    setInputAmount,
    outputAmount,
    inputDollarAmount,
    outputDollarAmount,
    activePreset,
    applyHalf,
    applyMax,
    switchTokens,
    isQuoting,
    isSwapping,
    hasInsufficientBalance,
    executeSwap,
    pickerTarget,
    openPicker,
    closePicker,
    selectToken,
  } = useSwapScreen(resolvedParams);

  const handleClose = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/portfolio');
    }
  }, [router]);

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      {/* Header (Figma node 447:2252) */}
      <SwapHeader onClose={handleClose} />

      <KeyboardAvoidingView style={styles.keyboardContainer} behavior="padding">
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 24) },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Main Swap Container */}
          <View style={styles.swapCardsContainer}>
            {/* Input Token Card (Figma node 447:2262) */}
            <TokenAmountCard
              label="You pay"
              token={inputToken}
              amount={inputAmount}
              onChangeAmount={setInputAmount}
              dollarAmount={inputDollarAmount}
              onPressTokenSelect={() => openPicker('input')}
              onPressHalf={applyHalf}
              onPressMax={applyMax}
              activePreset={activePreset}
              hasInsufficientBalance={hasInsufficientBalance}
              isEditable={true}
              showFeeInfo={false}
            />

            {/* Switch Button (Figma node 447:2294) */}
            <SwapSwitchButton onPress={switchTokens} />

            {/* Output Token Card (Figma node 447:2275) */}
            <TokenAmountCard
              label="You receive"
              token={outputToken}
              amount={outputAmount}
              dollarAmount={outputDollarAmount}
              onPressTokenSelect={() => openPicker('output')}
              isEditable={false}
              isQuoting={isQuoting}
              showFeeInfo={true}
              feeText={t('swapUi.fees')}
            />
          </View>

          {/* Make Swap Action Button (Figma node 447:2313) */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Make swap"
            onPress={executeSwap}
            disabled={isSwapping || hasInsufficientBalance}
            style={({ pressed }) => [
              styles.swapButton,
              (isSwapping || hasInsufficientBalance) && styles.swapButtonDisabled,
              pressed && !isSwapping && !hasInsufficientBalance && styles.pressed,
            ]}
          >
            {isSwapping ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <AppText style={styles.swapButtonText}>
                {hasInsufficientBalance
                  ? `Insufficient ${inputToken.ticker.replace(/^\$/u, '')} balance`
                  : t('swapUi.makeSwap')}
              </AppText>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Token Selector Modal */}
      <TokenPickerModal
        visible={pickerTarget !== null}
        onClose={closePicker}
        onSelectToken={selectToken}
        tokens={availableTokens}
        mode={pickerTarget === 'input' ? 'input' : 'output'}
      />
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    flexGrow: 1,
  },
  swapCardsContainer: {
    width: '100%',
    alignItems: 'center',
  },
  swapButton: {
    width: '100%',
    height: 57,
    backgroundColor: '#FF4245',
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 36,
    shadowColor: '#FF4245',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 14,
    elevation: 4,
  },
  swapButtonDisabled: {
    opacity: 0.55,
    shadowOpacity: 0,
  },
  swapButtonText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 18,
    lineHeight: 21,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.96 }],
  },
});
