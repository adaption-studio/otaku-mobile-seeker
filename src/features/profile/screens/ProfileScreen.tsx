import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import {
  type PickerItemOption,
  PreferencePickerModal,
} from '../components/PreferencePickerModal';
import { ProfileSettingCard } from '../components/ProfileSettingCard';
import { ProfileTabs } from '../components/ProfileTabs';
import { ToggleSwitch } from '../components/ToggleSwitch';
import {
  CURRENCY_OPTIONS,
  type CurrencyOption,
  LANGUAGE_OPTIONS,
  type LanguageOption,
} from '../domain/profileTypes';
import {
  getCurrencyLabel,
  getLanguageLabel,
} from '../domain/settingsFormatters';
import { useProfileSettings } from '../hooks/useProfileSettings';

type PickerKind = 'language' | 'currency' | null;

const LANGUAGE_PICKER_ITEMS: readonly PickerItemOption[] = LANGUAGE_OPTIONS.map((item) => ({
  value: item.code,
  title: item.nativeLabel,
  subtitle: item.englishName !== item.nativeLabel ? item.englishName : undefined,
}));

const CURRENCY_PICKER_ITEMS: readonly PickerItemOption[] = CURRENCY_OPTIONS.map((item) => ({
  value: item.code,
  title: item.code,
  subtitle: item.name,
  badge: item.symbol,
}));

function isCurrencyCode(value: string): value is CurrencyOption {
  return CURRENCY_OPTIONS.some((item) => item.code === value);
}

function isLanguageCode(value: string): value is LanguageOption {
  return LANGUAGE_OPTIONS.some((item) => item.code === value);
}

export const ProfileScreen = memo(function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const [activePicker, setActivePicker] = useState<PickerKind>(null);

  const {
    activeTab,
    setActiveTab,
    settings,
    setUsername,
    setLanguage,
    setCurrency,
    setAutoRefresh,
    setSoundEffects,
    setHapticFeedback,
    setPushNotifications,
    setTransactionAlerts,
    setMarketAlerts,
    setSecurityAlerts,
    setHideSmallBalances,
    setCompactMode,
  } = useProfileSettings();

  const handleSelectPickerValue = useCallback(
    (value: string) => {
      if (activePicker === 'language' && isLanguageCode(value)) {
        setLanguage(value);
      } else if (activePicker === 'currency' && isCurrencyCode(value)) {
        setCurrency(value);
      }
    },
    [activePicker, setCurrency, setLanguage],
  );

  const pickerConfig = useMemo(() => {
    if (activePicker === 'currency') {
      return {
        title: 'Currency',
        options: CURRENCY_PICKER_ITEMS,
        selectedValue: settings.currency,
      };
    }

    return {
      title: 'Language',
      options: LANGUAGE_PICKER_ITEMS,
      selectedValue: settings.language,
    };
  }, [activePicker, settings.currency, settings.language]);

  const renderGeneralTab = useCallback(
    () => (
      <>
        <ProfileSettingCard
          title="Username"
          subtitle="Your display name in the app"
        >
          <AppSquircle
            borderRadius={12}
            borderSmoothing={1}
            backgroundColor="#282828"
            borderWidth={1}
            borderColor="rgba(255, 255, 255, 0.08)"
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

        <ProfileSettingCard
          title="Language"
          subtitle="Choose your preferred display language"
          onPress={() => setActivePicker('language')}
        >
          <View style={styles.selectorRow}>
            <View style={styles.valuePill}>
              <AppText style={styles.valueText} numberOfLines={1}>
                {getLanguageLabel(settings.language)}
              </AppText>
            </View>
            <Ionicons
              name="chevron-forward"
              size={16}
              color="rgba(255, 255, 255, 0.45)"
            />
          </View>
        </ProfileSettingCard>

        <ProfileSettingCard
          title="Default Currency"
          subtitle="Display balances and prices in your currency"
          onPress={() => setActivePicker('currency')}
        >
          <View style={styles.selectorRow}>
            <View style={styles.valuePill}>
              <AppText style={styles.valueText} numberOfLines={1}>
                {getCurrencyLabel(settings.currency)}
              </AppText>
            </View>
            <Ionicons
              name="chevron-forward"
              size={16}
              color="rgba(255, 255, 255, 0.45)"
            />
          </View>
        </ProfileSettingCard>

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
      setHapticFeedback,
      setSoundEffects,
      setUsername,
      settings.autoRefresh,
      settings.currency,
      settings.hapticFeedback,
      settings.language,
      settings.soundEffects,
      settings.username,
    ],
  );

  const renderNotificationsTab = useCallback(
    () => (
      <>
        <ProfileSettingCard
          title="Notifications"
          subtitle="Receive notifications for key wallet events"
        >
          <ToggleSwitch
            value={settings.pushNotifications}
            onValueChange={setPushNotifications}
            accessibilityLabel="Toggle notifications"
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
      settings.compactMode,
      settings.hideSmallBalances,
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

      <PreferencePickerModal
        visible={activePicker !== null}
        title={pickerConfig.title}
        options={pickerConfig.options}
        selectedValue={pickerConfig.selectedValue}
        onSelect={handleSelectPickerValue}
        onClose={() => setActivePicker(null)}
      />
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
    paddingVertical: 7,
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
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  valuePill: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 6,
    maxWidth: 128,
  },
  valueText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13,
    lineHeight: 17,
    color: palette.white,
  },
});
