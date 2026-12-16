import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { resolveUserAvatarUri } from '@/services/profile/defaultAvatars';
import { useWalletProfile } from '@/services/profile/useWalletProfile';
import { useActiveWalletAddress } from '@/services/wallet/walletAccountService';
import {
  WIDGET_SOURCE_OPTIONS,
  WIDGET_THEME_OPTIONS,
  type WidgetMarketSource,
  type WidgetThemePreference,
} from '@/services/widgets/widgetTypes';
import { useTranslation } from '@/shared/hooks/useTranslation';
import {
  type PickerItemOption,
  PreferencePickerModal,
} from '../components/PreferencePickerModal';
import { ProfileSettingCard } from '../components/ProfileSettingCard';
import { ProfileTabs } from '../components/ProfileTabs';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { WalletSecretsModal, type WalletSecretViewMode } from '../components/WalletSecretsModal';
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

type PickerKind = 'language' | 'currency' | 'widgetSource' | 'widgetTheme' | null;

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

const WIDGET_SOURCE_PICKER_ITEMS: readonly PickerItemOption[] = WIDGET_SOURCE_OPTIONS.map((item) => ({
  value: item.value,
  title: item.title,
  subtitle: item.subtitle,
}));

const WIDGET_THEME_PICKER_ITEMS: readonly PickerItemOption[] = WIDGET_THEME_OPTIONS.map((item) => ({
  value: item.value,
  title: item.title,
  subtitle: item.subtitle,
}));

function isCurrencyCode(value: string): value is CurrencyOption {
  return CURRENCY_OPTIONS.some((item) => item.code === value);
}

function isLanguageCode(value: string): value is LanguageOption {
  return LANGUAGE_OPTIONS.some((item) => item.code === value);
}

function isWidgetSource(value: string): value is WidgetMarketSource {
  return WIDGET_SOURCE_OPTIONS.some((item) => item.value === value);
}

function isWidgetTheme(value: string): value is WidgetThemePreference {
  return WIDGET_THEME_OPTIONS.some((item) => item.value === value);
}

function getWidgetSourceLabel(source: WidgetMarketSource): string {
  return WIDGET_SOURCE_OPTIONS.find((item) => item.value === source)?.title ?? 'Top Memes';
}

function getWidgetThemeLabel(theme: WidgetThemePreference): string {
  return WIDGET_THEME_OPTIONS.find((item) => item.value === theme)?.title ?? 'Auto (System)';
}

export const ProfileScreen = memo(function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const walletProfile = useWalletProfile();
  const activeAddress = useActiveWalletAddress();
  const [activePicker, setActivePicker] = useState<PickerKind>(null);
  const [secretModalMode, setSecretModalMode] = useState<WalletSecretViewMode | null>(null);

  const {
    activeTab,
    setActiveTab,
    settings,
    savedUsername,
    usernameStatus,
    usernameFeedback,
    setUsername,
    saveUsername,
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
    setWidgetSource,
    setWidgetTheme,
  } = useProfileSettings();

  const handleSelectPickerValue = useCallback(
    (value: string) => {
      if (activePicker === 'language' && isLanguageCode(value)) {
        setLanguage(value);
      } else if (activePicker === 'currency' && isCurrencyCode(value)) {
        setCurrency(value);
      } else if (activePicker === 'widgetSource' && isWidgetSource(value)) {
        setWidgetSource(value);
      } else if (activePicker === 'widgetTheme' && isWidgetTheme(value)) {
        setWidgetTheme(value);
      }
    },
    [activePicker, setCurrency, setLanguage, setWidgetSource, setWidgetTheme],
  );

  const pickerConfig = useMemo(() => {
    if (activePicker === 'currency') {
      return {
        title: t('profileSettings.currency.modalTitle'),
        options: CURRENCY_PICKER_ITEMS,
        selectedValue: settings.currency,
      };
    }

    if (activePicker === 'widgetSource') {
      return {
        title: 'Home Widget Feed',
        options: WIDGET_SOURCE_PICKER_ITEMS,
        selectedValue: settings.widgetSource,
      };
    }

    if (activePicker === 'widgetTheme') {
      return {
        title: 'Home Widget Theme',
        options: WIDGET_THEME_PICKER_ITEMS,
        selectedValue: settings.widgetTheme,
      };
    }

    return {
      title: t('profileSettings.language.modalTitle'),
      options: LANGUAGE_PICKER_ITEMS,
      selectedValue: settings.language,
    };
  }, [
    activePicker,
    settings.currency,
    settings.language,
    settings.widgetSource,
    settings.widgetTheme,
    t,
  ]);

  const canSaveUsername =
    settings.username.length >= 3 &&
    settings.username !== savedUsername &&
    (usernameStatus === 'available' || usernameStatus === 'error' || usernameStatus === 'idle');

  const renderGeneralTab = useCallback(
    () => (
      <>
        <ProfileSettingCard
          title={t('profileSettings.username.title')}
          subtitle={t('profileSettings.username.subtitle')}
        >
          <View style={styles.usernameColumn}>
            <View style={styles.usernameActionRow}>
              <AppSquircle
                borderRadius={12}
                borderSmoothing={1}
                backgroundColor="#282828"
                borderWidth={1}
                borderColor={
                  usernameStatus === 'taken' || usernameStatus === 'invalid'
                    ? '#FF453A'
                    : usernameStatus === 'available' || usernameStatus === 'saved'
                      ? '#30D158'
                      : 'rgba(255, 255, 255, 0.08)'
                }
                style={styles.usernameInputWrapper}
              >
                <TextInput
                  style={styles.usernameInput}
                  value={settings.username}
                  onChangeText={setUsername}
                  onSubmitEditing={() => {
                    if (canSaveUsername) {
                      void saveUsername();
                    }
                  }}
                  placeholder={t('profileSettings.username.placeholder')}
                  placeholderTextColor="rgba(255, 255, 255, 0.35)"
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={14}
                  returnKeyType="done"
                  selectionColor={palette.brandRed}
                />
              </AppSquircle>

              {settings.username !== savedUsername || usernameStatus === 'saving' ? (
                <Pressable
                  accessibilityLabel="Save username"
                  accessibilityRole="button"
                  disabled={!canSaveUsername}
                  onPress={() => {
                    void saveUsername();
                  }}
                  style={[
                    styles.saveUsernameBtn,
                    !canSaveUsername && styles.saveUsernameBtnDisabled,
                  ]}
                >
                  <AppText style={styles.saveUsernameText}>
                    {usernameStatus === 'saving' ? '...' : 'Save'}
                  </AppText>
                </Pressable>
              ) : null}
            </View>

            {usernameFeedback ? (
              <AppText
                numberOfLines={1}
                style={[
                  styles.usernameStatusText,
                  (usernameStatus === 'taken' ||
                    usernameStatus === 'invalid' ||
                    usernameStatus === 'error') &&
                    styles.usernameStatusError,
                  (usernameStatus === 'available' || usernameStatus === 'saved') &&
                    styles.usernameStatusOk,
                ]}
              >
                {usernameFeedback}
              </AppText>
            ) : null}
          </View>
        </ProfileSettingCard>

        <ProfileSettingCard
          title={t('profileSettings.language.title')}
          subtitle={t('profileSettings.language.subtitle')}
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
          title={t('profileSettings.currency.title')}
          subtitle={t('profileSettings.currency.subtitle')}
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
          title={t('profileSettings.autoRefresh.title')}
          subtitle={t('profileSettings.autoRefresh.subtitle')}
        >
          <ToggleSwitch
            value={settings.autoRefresh}
            onValueChange={setAutoRefresh}
            accessibilityLabel={t('profileSettings.autoRefresh.title')}
          />
        </ProfileSettingCard>

        <ProfileSettingCard
          title={t('profileSettings.soundEffects.title')}
          subtitle={t('profileSettings.soundEffects.subtitle')}
        >
          <ToggleSwitch
            value={settings.soundEffects}
            onValueChange={setSoundEffects}
            accessibilityLabel={t('profileSettings.soundEffects.title')}
          />
        </ProfileSettingCard>

        <ProfileSettingCard
          title={t('profileSettings.hapticFeedback.title')}
          subtitle={t('profileSettings.hapticFeedback.subtitle')}
        >
          <ToggleSwitch
            value={settings.hapticFeedback}
            onValueChange={setHapticFeedback}
            accessibilityLabel={t('profileSettings.hapticFeedback.title')}
          />
        </ProfileSettingCard>
      </>
    ),
    [
      canSaveUsername,
      saveUsername,
      savedUsername,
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
      t,
      usernameFeedback,
      usernameStatus,
    ],
  );

  const renderSecurityTab = useCallback(
    () => (
      <>
        <ProfileSettingCard
          title="Recovery Phrase"
          subtitle="View your secret 12-word backup phrase"
          onPress={() => setSecretModalMode('mnemonic')}
        >
          <View style={styles.selectorRow}>
            <View style={styles.valuePill}>
              <AppText style={styles.valueText} numberOfLines={1}>
                View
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
          title="Private Key"
          subtitle="Export your Base58 Solana private key"
          onPress={() => setSecretModalMode('privateKey')}
        >
          <View style={styles.selectorRow}>
            <View style={styles.valuePill}>
              <AppText style={styles.valueText} numberOfLines={1}>
                Reveal
              </AppText>
            </View>
            <Ionicons
              name="chevron-forward"
              size={16}
              color="rgba(255, 255, 255, 0.45)"
            />
          </View>
        </ProfileSettingCard>

        <View style={styles.securityNoteBox}>
          <Ionicons color="rgba(255, 255, 255, 0.5)" name="shield-checkmark-outline" size={16} />
          <AppText style={styles.securityNoteText}>
            Biometric or PIN verification is required before revealing keys. Screenshots are blocked only while viewing your recovery phrase or private key.
          </AppText>
        </View>
      </>
    ),
    [],
  );

  const renderNotificationsTab = useCallback(
    () => (
      <>
        <ProfileSettingCard
          title={t('profileSettings.pushNotifications.title')}
          subtitle={t('profileSettings.pushNotifications.subtitle')}
        >
          <ToggleSwitch
            value={settings.pushNotifications}
            onValueChange={setPushNotifications}
            accessibilityLabel={t('profileSettings.pushNotifications.title')}
          />
        </ProfileSettingCard>

        <ProfileSettingCard
          title={t('profileSettings.transactionAlerts.title')}
          subtitle={t('profileSettings.transactionAlerts.subtitle')}
        >
          <ToggleSwitch
            value={settings.transactionAlerts}
            onValueChange={setTransactionAlerts}
            accessibilityLabel={t('profileSettings.transactionAlerts.title')}
          />
        </ProfileSettingCard>

        <ProfileSettingCard
          title={t('profileSettings.marketAlerts.title')}
          subtitle={t('profileSettings.marketAlerts.subtitle')}
        >
          <ToggleSwitch
            value={settings.marketAlerts}
            onValueChange={setMarketAlerts}
            accessibilityLabel={t('profileSettings.marketAlerts.title')}
          />
        </ProfileSettingCard>

        <ProfileSettingCard
          title={t('profileSettings.securityAlerts.title')}
          subtitle={t('profileSettings.securityAlerts.subtitle')}
        >
          <ToggleSwitch
            value={settings.securityAlerts}
            onValueChange={setSecurityAlerts}
            accessibilityLabel={t('profileSettings.securityAlerts.title')}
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
      t,
    ],
  );

  const renderDisplayTab = useCallback(
    () => (
      <>
        <ProfileSettingCard
          title={t('profileSettings.hideSmallBalances.title')}
          subtitle={t('profileSettings.hideSmallBalances.subtitle')}
        >
          <ToggleSwitch
            value={settings.hideSmallBalances}
            onValueChange={setHideSmallBalances}
            accessibilityLabel={t('profileSettings.hideSmallBalances.title')}
          />
        </ProfileSettingCard>

        <ProfileSettingCard
          title={t('profileSettings.compactMode.title')}
          subtitle={t('profileSettings.compactMode.subtitle')}
        >
          <ToggleSwitch
            value={settings.compactMode}
            onValueChange={setCompactMode}
            accessibilityLabel={t('profileSettings.compactMode.title')}
          />
        </ProfileSettingCard>

        <ProfileSettingCard
          title="Home Widget Feed"
          subtitle="Choose what your home screen widget shows"
          onPress={() => setActivePicker('widgetSource')}
        >
          <View style={styles.selectorRow}>
            <View style={styles.valuePill}>
              <AppText style={styles.valueText} numberOfLines={1}>
                {getWidgetSourceLabel(settings.widgetSource)}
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
          title="Home Widget Theme"
          subtitle="Follow system theme or force light/dark"
          onPress={() => setActivePicker('widgetTheme')}
        >
          <View style={styles.selectorRow}>
            <View style={styles.valuePill}>
              <AppText style={styles.valueText} numberOfLines={1}>
                {getWidgetThemeLabel(settings.widgetTheme)}
              </AppText>
            </View>
            <Ionicons
              name="chevron-forward"
              size={16}
              color="rgba(255, 255, 255, 0.45)"
            />
          </View>
        </ProfileSettingCard>
      </>
    ),
    [
      setCompactMode,
      setHideSmallBalances,
      settings.compactMode,
      settings.hideSmallBalances,
      settings.widgetSource,
      settings.widgetTheme,
      t,
    ],
  );

  const avatarUri = useMemo(
    () => resolveUserAvatarUri(walletProfile?.avatarUrl, activeAddress),
    [activeAddress, walletProfile?.avatarUrl],
  );

  const displayHandle = useMemo(() => {
    const rawName = savedUsername || walletProfile?.username || settings.username;

    if (rawName.length > 0) {
      return `@${rawName}`;
    }

    return activeAddress ? `${activeAddress.slice(0, 4)}…${activeAddress.slice(-4)}` : 'Otaku Wallet';
  }, [activeAddress, savedUsername, settings.username, walletProfile?.username]);

  const shortWalletAddress = useMemo(
    () => (activeAddress ? `${activeAddress.slice(0, 6)}…${activeAddress.slice(-4)}` : ''),
    [activeAddress],
  );

  return (
    <AppScreen
      edges={[]}
      style={[styles.screen, { paddingTop: insets.top + 14 }]}
    >
      <View style={styles.identityBannerWrap}>
        <AppSquircle
          borderRadius={22}
          borderSmoothing={1}
          backgroundColor="#202020"
          borderWidth={1}
          borderColor="rgba(255, 255, 255, 0.06)"
          style={styles.identityBanner}
        >
          <Image source={{ uri: avatarUri }} style={styles.identityAvatar} contentFit="cover" />
          <View style={styles.identityMeta}>
            <AppText style={styles.identityHandle} numberOfLines={1}>
              {displayHandle}
            </AppText>
            {shortWalletAddress.length > 0 ? (
              <AppText style={styles.identityAddress} numberOfLines={1}>
                {shortWalletAddress}
              </AppText>
            ) : null}
          </View>
        </AppSquircle>
      </View>

      <ProfileTabs activeTab={activeTab} onSelectTab={setActiveTab} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {activeTab === 'general' && renderGeneralTab()}
        {activeTab === 'security' && renderSecurityTab()}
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

      <WalletSecretsModal
        visible={secretModalMode !== null}
        mode={secretModalMode}
        onClose={() => setSecretModalMode(null)}
      />
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  identityBannerWrap: {
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  identityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  identityAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  identityMeta: {
    flex: 1,
    gap: 2,
  },
  identityHandle: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    color: palette.white,
  },
  identityAddress: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 110,
  },
  usernameColumn: {
    alignItems: 'flex-end',
    gap: 5,
  },
  usernameActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  usernameInputWrapper: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    minWidth: 112,
    maxWidth: 138,
  },
  usernameInput: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: palette.white,
    padding: 0,
    textAlign: 'center',
  },
  saveUsernameBtn: {
    backgroundColor: palette.brandRed,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  saveUsernameBtnDisabled: {
    opacity: 0.45,
  },
  saveUsernameText: {
    fontFamily: Fonts.semibold,
    fontSize: 12,
    color: palette.white,
  },
  usernameStatusText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.55)',
    textAlign: 'right',
    maxWidth: 185,
  },
  usernameStatusError: {
    color: '#FF6B6B',
  },
  usernameStatusOk: {
    color: '#30D158',
  },
  securityNoteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 6,
    paddingTop: 8,
  },
  securityNoteText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: 'rgba(255, 255, 255, 0.48)',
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
