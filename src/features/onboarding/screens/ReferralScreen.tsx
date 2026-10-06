import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Text, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { AppScreen } from '@/design/components/AppScreen';
import { validateReferralCode } from '@/services/referral/referralApi';
import { ClipboardButton, RedButton, styles } from '../components/onboardingUi';
import { onboardingRepository } from '../data/onboardingRepository';
import { OnboardingCopy } from '../domain/onboardingCopy';

export function ReferralScreen() {
  const [code, setCode] = useState('');
  const [isValidating, setIsValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const translateX = useSharedValue(0);

  const shake = useCallback(() => {
    translateX.value = withSequence(
      withTiming(-10, { duration: 50 }),
      withTiming(10, { duration: 50 }),
      withTiming(-10, { duration: 50 }),
      withTiming(10, { duration: 50 }),
      withTiming(0, { duration: 50 }),
    );
  }, [translateX]);

  const animatedInput = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const onContinue = useCallback(async () => {
    const trimmed = code.trim();

    if (trimmed.length === 0) {
      router.push('/(auth)/notifications');

      return;
    }

    setIsValidating(true);
    setError(null);

    try {
      const result = await validateReferralCode(trimmed);

      if (result.valid) {
        onboardingRepository.setReferralCode(trimmed);
        router.push('/(auth)/notifications');
      } else {
        setError(result.message ?? OnboardingCopy.referral.invalid);
        shake();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : OnboardingCopy.referral.invalid);
      shake();
    } finally {
      setIsValidating(false);
    }
  }, [code, shake]);

  const onPaste = useCallback(async () => {
    const text = await Clipboard.getStringAsync();

    if (text.length > 0) {
      setCode(text.trim());
    }
  }, []);

  return (
    <AppScreen style={styles.container}>
      <KeyboardAvoidingView behavior="height" style={styles.container}>
        <View style={[styles.content, styles.contentTop]}>
          <View style={styles.headerContainer}>
            <Text style={styles.title}>{OnboardingCopy.referral.title}</Text>
          </View>

          <View style={styles.bottomSection}>
            <View style={styles.actionArea}>
              {error !== null ? <Text style={styles.errorText}>{error}</Text> : null}

              <Animated.View style={[styles.inputContainer, animatedInput]}>
                <TextInput
                  style={styles.input}
                  placeholder={OnboardingCopy.referral.placeholder}
                  placeholderTextColor="#888888"
                  value={code}
                  onChangeText={(text) => {
                    setCode(text);

                    if (error !== null) {
                      setError(null);
                    }
                  }}
                  autoCapitalize="characters"
                  editable={!isValidating}
                />
              </Animated.View>

              <ClipboardButton
                label={OnboardingCopy.referral.paste}
                onPress={() => {
                  void onPaste();
                }}
              />

              <RedButton
                label={OnboardingCopy.referral.action}
                onPress={() => {
                  void onContinue();
                }}
                loading={isValidating}
              />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </AppScreen>
  );
}
