import { SeekerConnectButton } from '@solana-mobile/seeker-connect-react-native';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { AppButton } from '@/design/components/AppButton';
import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Spacing } from '@/design/foundations/spacing';
import { OnboardingAnimation } from '../components/OnboardingAnimation';
import { TermsCheckbox } from '../components/TermsCheckbox';
import { useOnboardingCopy } from '../hooks/useOnboardingCopy';
import { useOnboardingStart } from '../hooks/useOnboardingStart';

export function OnboardingStartScreen() {
  const copy = useOnboardingCopy();

  const {
    agreed,
    toggleAgreed,
    openTerms,
    createWallet,
    importWallet,
    connectSeeker,
    isSeeker,
    isWorking,
  } = useOnboardingStart();

  const showSeekerSplitRow = isSeeker && Platform.OS === 'android';

  return (
    <AppScreen style={styles.screen}>
      {/* Fixed dark brand screen: force light system bar content. */}
      <StatusBar style="light" />
      <NavigationBar style="light" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.animation}>
          <OnboardingAnimation />
        </View>

        <View style={styles.actions}>
          <AppText variant="title" align="center" style={styles.headline}>
            {copy.headline}
          </AppText>

          <TermsCheckbox agreed={agreed} onToggle={toggleAgreed} onPressTerms={openTerms} />

          {showSeekerSplitRow ? (
            <View style={styles.seekerPrimaryRow}>
              <View style={[styles.rowHalf, (!agreed || isWorking) && styles.disabledNativeWrap]}>
                <SeekerConnectButton
                  variant="connect"
                  theme="dark"
                  enabled={agreed && !isWorking}
                  onPress={() => {
                    void connectSeeker();
                  }}
                  style={styles.seekerButton}
                />
              </View>

              <AppButton
                label={copy.createWallet}
                onPress={createWallet}
                disabled={!agreed || isWorking}
                style={styles.rowCreateButton}
              />
            </View>
          ) : (
            <AppButton
              label={copy.createWallet}
              onPress={createWallet}
              disabled={!agreed || isWorking}
              loading={isWorking}
            />
          )}

          <AppButton
            label={copy.existingWallet}
            variant="inverse"
            onPress={importWallet}
            disabled={!agreed || isWorking}
          />
        </View>
      </ScrollView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: palette.ink,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingBottom: Spacing.five,
  },
  animation: {
    alignItems: 'center',
    marginTop: Spacing.six,
  },
  actions: {
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  headline: {
    color: palette.cream,
    marginBottom: Spacing.two,
  },
  seekerPrimaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  rowHalf: {
    flex: 1,
  },
  disabledNativeWrap: {
    opacity: 0.5,
  },
  seekerButton: {
    height: 56,
    width: '100%',
  },
  rowCreateButton: {
    flex: 1,
    minHeight: 56,
    paddingHorizontal: Spacing.two,
  },
});
