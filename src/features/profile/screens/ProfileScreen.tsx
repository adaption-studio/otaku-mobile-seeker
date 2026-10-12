import { memo, useCallback } from 'react';
import { ScrollView, StyleSheet, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { GamificationCard } from '@/features/gamification';
import { ProfileSettingCard } from '../components/ProfileSettingCard';
import { ProfileTabs } from '../components/ProfileTabs';
import { SegmentedCurrencyToggle } from '../components/SegmentedCurrencyToggle';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { useProfileSettings } from '../hooks/useProfileSettings';

export const ProfileScreen = memo(function ProfileScreen() {
  const insets = useSafeAreaInsets();

  const {
    activeTab,
    setActiveTab,
    settings,
    setUsername,
    setCurrency,
    setAutoRefresh,
    setSoundEffects,
    setHapticFeedback,
    setPushNotifications,
    setTransactionAlerts,
    setMarketAlerts,
    setSecurityAlerts,
    setHideSmallBalances,
    setShowMarketCap,
    setCompactMode,
  } = useProfileSettings();

  const renderGeneralTab = useCallback(
    () => (
      <>
        <GamificationCard />

        {/* Username */}
        <ProfileSettingCard
          title="Username"
          subtitle="Your display name in the app"
        >
          <AppSquircle
            borderRadius={14}
            borderSmoothing={1}
            backgroundColor="#2A2A2A"
            borderWidth={1}
            borderColor="rgba(255, 255, 255, 0.06)"
            style={styles.usernameInputWrapper}
          >
            <TextInput
              style={styles.usernameInput}
              value={settings.username}
              onChangeText={setUsername}
              placeholder="Enter username"
              placeholderTextColor="rgba(255, 255, 255, 0.35)"
              autoCapitalize="none"
              autoCorrect={false}
              selectionColor={palette.brandRed}
            />
          </AppSquircle>
        </ProfileSettingCard>

        {/* Theme */}
        <ProfileSettingCard
          title="Theme"
          subtitle="Customize the visual appearance of the terminal"
        >
          <AppText style={styles.valueText}>{settings.theme}</AppText>
        </ProfileSettingCard>

        {/* Language */}
        <ProfileSettingCard
          title="Language"
          subtitle="Select your preferred language"
        >
          <AppText style={styles.valueText}>{settings.language}</AppText>
        </ProfileSettingCard>

        {/* Default Currency */}
        <ProfileSettingCard
          title="Default Currency"
          subtitle="Display values in USD or SOL"
        >
          <SegmentedCurrencyToggle
            value={settings.currency}
            onChange={setCurrency}
          />
        </ProfileSettingCard>

        {/* Auto-refresh Data */}
        <ProfileSettingCard
          title="Auto-refresh Data"
          subtitle="Automatically fetch latest market and portfolio data"
        >
          <ToggleSwitch
            value={settings.autoRefresh}
            onValueChange={setAutoRefresh}
            accessibilityLabel="Toggle auto-refresh data"
          />
        </ProfileSettingCard>

        {/* Sound Effects */}
        <ProfileSettingCard
          title="Sound Effects"
          subtitle="Play sounds for notifications and actions"
        >
          <ToggleSwitch
            value={settings.soundEffects}
            onValueChange={setSoundEffects}
            accessibilityLabel="Toggle sound effects"
          />
        </ProfileSettingCard>

        {/* Haptic Feedback */}
        <ProfileSettingCard
          title="Haptic Feedback"
          subtitle="Tactile vibration for actions and interactions"
        >
          <ToggleSwitch
            value={settings.hapticFeedback}
            onValueChange={setHapticFeedback}
            accessibilityLabel="Toggle haptic feedback"
          />
        </ProfileSettingCard>
      </>
    ),
    [
      setAutoRefresh,
      setCurrency,
      setHapticFeedback,
      setSoundEffects,
      setUsername,
      settings.autoRefresh,
      settings.currency,
      settings.hapticFeedback,
      settings.language,
      settings.soundEffects,
      settings.theme,
      settings.username,
    ],
  );

  const renderNotificationsTab = useCallback(
    () => (
      <>
        <ProfileSettingCard
          title="Push Notifications"
          subtitle="Receive notifications for key wallet events"
        >
          <ToggleSwitch
            value={settings.pushNotifications}
            onValueChange={setPushNotifications}
            accessibilityLabel="Toggle push notifications"
          />
        </ProfileSettingCard>

        <ProfileSettingCard
          title="Transaction Alerts"
          subtitle="Get notified when transfers and swaps are confirmed"
        >
          <ToggleSwitch
            value={settings.transactionAlerts}
            onValueChange={setTransactionAlerts}
            accessibilityLabel="Toggle transaction alerts"
          />
        </ProfileSettingCard>

        <ProfileSettingCard
          title="Market Alerts"
          subtitle="Alerts for high volatility and trending tokens"
        >
          <ToggleSwitch
            value={settings.marketAlerts}
            onValueChange={setMarketAlerts}
            accessibilityLabel="Toggle market alerts"
          />
        </ProfileSettingCard>

        <ProfileSettingCard
          title="Security Alerts"
          subtitle="Instant alerts for authorization and Seed Vault activity"
        >
          <ToggleSwitch
            value={settings.securityAlerts}
            onValueChange={setSecurityAlerts}
            accessibilityLabel="Toggle security alerts"
          />
        </ProfileSettingCard>
      </>
    ),
    [
      setMarketAlerts,
      setPushNotifications,
      setSecurityAlerts,
      setTransactionAlerts,
      settings.marketAlerts,
      settings.pushNotifications,
      settings.securityAlerts,
      settings.transactionAlerts,
    ],
  );

  const renderDisplayTab = useCallback(
    () => (
      <>
        <ProfileSettingCard
          title="Hide Small Balances"
          subtitle="Hide tokens and dust accounts under $1.00"
        >
          <ToggleSwitch
            value={settings.hideSmallBalances}
            onValueChange={setHideSmallBalances}
            accessibilityLabel="Toggle hide small balances"
          />
        </ProfileSettingCard>

        <ProfileSettingCard
          title="Show Market Cap"
          subtitle="Display token market capitalization across lists"
        >
          <ToggleSwitch
            value={settings.showMarketCap}
            onValueChange={setShowMarketCap}
            accessibilityLabel="Toggle show market cap"
          />
        </ProfileSettingCard>

        <ProfileSettingCard
          title="Compact Mode"
          subtitle="Reduce card heights to fit more content on screen"
        >
          <ToggleSwitch
            value={settings.compactMode}
            onValueChange={setCompactMode}
            accessibilityLabel="Toggle compact mode"
          />
        </ProfileSettingCard>
      </>
    ),
    [
      setCompactMode,
      setHideSmallBalances,
      setShowMarketCap,
      settings.compactMode,
      settings.hideSmallBalances,
      settings.showMarketCap,
    ],
  );

  return (
    <AppScreen
      edges={[]}
      style={[styles.screen, { paddingTop: insets.top + 14 }]}
    >
      <ProfileTabs activeTab={activeTab} onSelectTab={setActiveTab} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {activeTab === 'general' && renderGeneralTab()}
        {activeTab === 'notifications' && renderNotificationsTab()}
        {activeTab === 'display' && renderDisplayTab()}
      </ScrollView>
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 110,
  },
  usernameInputWrapper: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    minWidth: 130,
    maxWidth: 160,
  },
  usernameInput: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: palette.white,
    padding: 0,
    textAlign: 'center',
  },
  valueText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    lineHeight: 18,
    color: palette.white,
  },
});
