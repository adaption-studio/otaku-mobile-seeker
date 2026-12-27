import { useRouter } from 'expo-router';
import { memo, useCallback } from 'react';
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
import { TokenAmountCard } from '@/features/swap/components/TokenAmountCard';
import { TokenPickerModal } from '@/features/swap/components/TokenPickerModal';
import { useTranslation } from '@/shared/hooks/useTranslation';
import { useWalletTokens } from '@/shared/tokens/useWalletTokens';
import { PrivateSendRow } from '../components/PrivateSendRow';
import { RecipientInputCard } from '../components/RecipientInputCard';
import { SendHeader } from '../components/SendHeader';
import { useSendScreen } from '../hooks/useSendScreen';

interface SendScreenProps {
  initialTokenTicker?: string;
  initialRecipient?: string;
}

export const SendScreen = memo(function SendScreen({
  initialTokenTicker,
  initialRecipient,
}: SendScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const { tokens, refresh: refreshTokens } = useWalletTokens();

  const {
    token,
    setToken,
    amount,
    setAmount,
    recipient,
    setRecipient,
    isPrivate,
    togglePrivate,
    dollarAmount,
    hasInsufficientBalance,
    activePreset,
    applyHalf,
    applyMax,
    isSending,
    executeSend,
    isPickerOpen,
    openPicker,
    closePicker,
  } = useSendScreen(initialTokenTicker, tokens, initialRecipient, () => {
    void refreshTokens();
  });

  const handleClose = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/portfolio');
    }
  }, [router]);

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      {/* Top Header (Figma node 447:2385) */}
      <SendHeader onClose={handleClose} />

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
          {/* Main Send Form */}
          <View style={styles.formContainer}>
            {/* Input Token Amount Card (Figma node 447:2393) */}
            <TokenAmountCard
              label="You send"
              token={token}
              amount={amount}
              onChangeAmount={setAmount}
              dollarAmount={dollarAmount}
              onPressTokenSelect={openPicker}
              onPressHalf={applyHalf}
              onPressMax={applyMax}
              activePreset={activePreset}
              hasInsufficientBalance={hasInsufficientBalance}
              isEditable={true}
              showFeeInfo={false}
            />

            {/* Recipient Address Input */}
            <RecipientInputCard
              value={recipient}
              onChangeText={setRecipient}
            />

            {/* Private Send Option (Figma node 447:2414) */}
            <PrivateSendRow
              enabled={isPrivate}
              onToggle={togglePrivate}
            />

            {/* Network Fee Summary Row */}
            <View style={styles.feeMetaRow}>
              <AppText style={styles.feeMetaLabel}>Network fee</AppText>
              <AppText style={styles.feeMetaValue}>Auto · ~0.000005 SOL</AppText>
            </View>
          </View>

          {/* Send Action Button (Figma node 447:2420) */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send transaction"
            onPress={executeSend}
            disabled={isSending || hasInsufficientBalance}
            style={({ pressed }) => [
              styles.sendButton,
              (isSending || hasInsufficientBalance) && styles.sendButtonDisabled,
              pressed && !isSending && !hasInsufficientBalance && styles.pressed,
            ]}
          >
            {isSending ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <AppText style={styles.sendButtonText}>
                {hasInsufficientBalance
                  ? `Insufficient ${token.ticker.replace(/^\$/u, '')} balance`
                  : t('sendUi.title')}
              </AppText>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Token Selector Modal */}
      <TokenPickerModal
        visible={isPickerOpen}
        onClose={closePicker}
        onSelectToken={setToken}
        tokens={tokens}
        mode="input"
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
  formContainer: {
    width: '100%',
  },
  feeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    marginTop: 14,
  },
  feeMetaLabel: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 16,
  },
  feeMetaValue: {
    color: 'rgba(255, 255, 255, 0.68)',
    fontFamily: Fonts.medium,
    fontSize: 13,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  sendButton: {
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
  sendButtonDisabled: {
    opacity: 0.55,
    shadowOpacity: 0,
  },
  sendButtonText: {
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
