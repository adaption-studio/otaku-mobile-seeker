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

  const { tokens } = useWalletTokens();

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
    isSending,
    executeSend,
    isPickerOpen,
    openPicker,
    closePicker,
  } = useSendScreen(initialTokenTicker, tokens, initialRecipient);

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
              token={token}
              amount={amount}
              onChangeAmount={setAmount}
              dollarAmount={dollarAmount}
              onPressTokenSelect={openPicker}
              isEditable={true}
              showFeeInfo={true}
              feeText={t('swapUi.fees')}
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
          </View>

          {/* Send Action Button (Figma node 447:2420) */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send transaction"
            onPress={executeSend}
            disabled={isSending}
            style={({ pressed }) => [
              styles.sendButton,
              isSending && styles.sendButtonDisabled,
              pressed && styles.pressed,
            ]}
          >
            {isSending ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <AppText style={styles.sendButtonText}>{t('sendUi.title')}</AppText>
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
  sendButton: {
    width: '100%',
    height: 57,
    backgroundColor: '#FF4245',
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 36,
  },
  sendButtonDisabled: {
    opacity: 0.6,
  },
  sendButtonText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 18,
    lineHeight: 21,
  },
  pressed: {
    opacity: 0.8,
  },
});
