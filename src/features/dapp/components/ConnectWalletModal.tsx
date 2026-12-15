import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useEffect, useMemo } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { dappPermissionsService } from '@/services/dapp';
import { useActiveWalletAddress } from '@/services/wallet/walletAccountService';
import { dappRequestStore } from '@/shared/dapp/dappRequestStore';
import { useSecureScreen } from '@/shared/hooks/useSecureScreen';
import { useTranslation } from '@/shared/hooks/useTranslation';

export const ConnectWalletModal = memo(function ConnectWalletModal() {
  useSecureScreen();

  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const activeAddress = useActiveWalletAddress();

  const { domain, requestId, url } = useLocalSearchParams<{
    domain?: string;
    requestId?: string;
    url?: string;
  }>();

  const numericId = Number(requestId ?? '0');
  const storedRequest = useMemo(() => dappRequestStore.get(numericId), [numericId]);
  const verifyInfo = storedRequest?.verifyInfo;
  const transport = storedRequest?.transport ?? 'webview';
  const isWalletConnect = transport === 'walletconnect';
  const isMwa = transport === 'mwa';

  const displayDomain = verifyInfo?.dappName || domain || 'dApp';
  const displayUrl = verifyInfo?.claimedOriginUrl || url;

  const isBlocked =
    verifyInfo?.isScam === true || verifyInfo?.verifyValidation === 'INVALID';

  const isVerifiedOrigin =
    !isBlocked &&
    (verifyInfo?.isLocallyVerifiedHttpsOrigin === true ||
      verifyInfo?.verifyValidation === 'VALID');

  // Ensure Android hardware-back / gesture dismissal never leaves a dangling pending waiter.
  useEffect(() => {
    return () => {
      if (dappRequestStore.get(numericId) !== null) {
        dappRequestStore.reject(numericId, 'connect', 'The user dismissed the connection prompt.');
      }
    };
  }, [numericId]);

  const handleConnect = useCallback(() => {
    if (isBlocked) {
      return;
    }

    if (!activeAddress) {
      Alert.alert(t('dappUi.walletLockedTitle'), t('dappUi.walletLockedBody'));

      return;
    }

    const completeConnect = async () => {
      if (transport === 'webview' && storedRequest?.originUrl) {
        try {
          await dappPermissionsService.grantPermission(storedRequest.originUrl, activeAddress);
        } catch (err: unknown) {
          Alert.alert(
            t('dappUi.insecureOriginTitle'),
            err instanceof Error ? err.message : 'Cannot grant permission to this origin.'
          );

          return;
        }
      }

      dappRequestStore.resolve(numericId, 'connect', { publicKey: activeAddress });
      router.back();
    };

    void completeConnect();
  }, [activeAddress, isBlocked, numericId, storedRequest?.originUrl, t, transport]);

  const handleDecline = useCallback(() => {
    dappRequestStore.reject(numericId, 'connect', 'The user rejected the connection.');
    router.back();
  }, [numericId]);

  return (
    <AppScreen edges={[]} style={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.iconCircle}>
            <Ionicons
              name={
                isBlocked
                  ? 'warning-outline'
                  : isMwa
                    ? 'phone-portrait-outline'
                    : isWalletConnect
                      ? 'qr-code-outline'
                      : 'globe-outline'
              }
              size={32}
              color={isBlocked ? '#F87171' : palette.sand}
            />
          </View>

          <View style={styles.transportPill}>
            <AppText style={styles.transportText}>
              {isMwa
                ? 'SOLANA MOBILE (MWA 2.0)'
                : isWalletConnect
                  ? 'WALLETCONNECT V2'
                  : 'IN-APP BROWSER'}
            </AppText>
          </View>

          <AppText style={styles.title}>{t('dappUi.connectWallet')}</AppText>
          <AppText style={[styles.domainText, isBlocked && styles.domainBlockedText]}>
            {displayDomain}
          </AppText>
          {displayUrl ? (
            <AppText style={styles.urlText} numberOfLines={1}>
              {displayUrl}
            </AppText>
          ) : null}

          <View
            style={[
              styles.verifyBadge,
              isBlocked
                ? styles.verifyBadgeDanger
                : isVerifiedOrigin
                  ? styles.verifyBadgeVerified
                  : styles.verifyBadgeWarn,
            ]}
          >
            <Ionicons
              name={
                isBlocked
                  ? 'alert-circle'
                  : isVerifiedOrigin
                    ? 'shield-checkmark'
                    : 'help-circle-outline'
              }
              size={14}
              color={isBlocked ? '#F87171' : isVerifiedOrigin ? '#4ADE80' : '#FBBF24'}
            />
            <AppText
              style={[
                styles.verifyBadgeText,
                { color: isBlocked ? '#F87171' : isVerifiedOrigin ? '#4ADE80' : '#FBBF24' },
              ]}
            >
              {isBlocked
                ? t('dappUi.phishingBlocked')
                : isVerifiedOrigin
                  ? isMwa && verifyInfo?.callingPackage
                    ? `Verified Android App (${verifyInfo.callingPackage})`
                    : t('dappUi.verifiedDomain')
                  : isMwa && verifyInfo?.associationSource === 'local-browser'
                    ? 'Local Browser (MWA 2.0)'
                    : t('dappUi.unverifiedOrigin')}
            </AppText>
          </View>

          {activeAddress ? (
            <View style={styles.accountBadge}>
              <View style={styles.accountDot} />
              <AppText style={styles.accountText}>
                {`${activeAddress.slice(0, 4)}...${activeAddress.slice(-4)}`}
              </AppText>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          {isBlocked ? (
            <View style={styles.dangerBox}>
              <Ionicons name="shield-outline" size={20} color="#F87171" />
              <AppText style={styles.dangerText}>
                {verifyInfo?.isScam
                  ? 'WalletConnect Verify identified this domain as a known scam. Connection has been disabled to protect your funds.'
                  : 'The sender origin does not match the domain claimed in its metadata. Connection is blocked.'}
              </AppText>
            </View>
          ) : null}

          <AppText style={styles.cardHeader}>{t('dappUi.requestedPermissions')}</AppText>

          <View style={styles.permItem}>
            <Ionicons name="checkmark-circle" size={18} color="#4ADE80" />
            <AppText style={styles.permText}>{t('dappUi.permViewBalance')}</AppText>
          </View>

          <View style={styles.permItem}>
            <Ionicons name="checkmark-circle" size={18} color="#4ADE80" />
            <AppText style={styles.permText}>
              {t('dappUi.permRequestApproval')}
            </AppText>
          </View>

          <View style={styles.securityDivider} />

          <View style={styles.permItem}>
            <Ionicons name="shield-checkmark" size={18} color={palette.sand} />
            <AppText style={styles.securityText}>
              {t('dappUi.keysStayInVault')}
            </AppText>
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('dappUi.decline')}
            style={styles.declineBtn}
            onPress={handleDecline}
          >
            <AppText style={styles.declineText}>{t('dappUi.decline')}</AppText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('dappUi.connect')}
            style={[styles.connectBtn, isBlocked && styles.connectBtnDisabled]}
            onPress={handleConnect}
            disabled={isBlocked}
          >
            <AppText style={styles.connectText}>
              {isBlocked ? t('dappUi.blocked') : t('dappUi.connect')}
            </AppText>
          </Pressable>
        </View>
      </View>
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  header: {
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 250, 242, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  transportPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  transportText: {
    color: 'rgba(255, 250, 242, 0.6)',
    fontFamily: Fonts.medium,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  title: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 24,
  },
  domainText: {
    color: '#4ADE80',
    fontFamily: Fonts.medium,
    fontSize: 16,
  },
  domainBlockedText: {
    color: '#F87171',
  },
  urlText: {
    color: 'rgba(255, 250, 242, 0.45)',
    fontFamily: Fonts.regular,
    fontSize: 13,
  },
  verifyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    marginTop: 2,
  },
  verifyBadgeVerified: {
    backgroundColor: 'rgba(74, 222, 128, 0.12)',
  },
  verifyBadgeWarn: {
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
  },
  verifyBadgeDanger: {
    backgroundColor: 'rgba(248, 113, 113, 0.14)',
  },
  verifyBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
  },
  accountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 250, 242, 0.08)',
    marginTop: 4,
  },
  accountDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ADE80',
  },
  accountText: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 12,
  },
  card: {
    borderRadius: 20,
    backgroundColor: 'rgba(255, 250, 242, 0.05)',
    borderWidth: 1,
    borderColor: '#333333',
    padding: 20,
    gap: 14,
  },
  dangerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(248, 113, 113, 0.12)',
  },
  dangerText: {
    color: '#FCA5A5',
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
  },
  cardHeader: {
    color: 'rgba(255, 250, 242, 0.4)',
    fontFamily: Fonts.medium,
    fontSize: 12,
    letterSpacing: 1,
  },
  permItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  permText: {
    color: palette.sand,
    fontFamily: Fonts.regular,
    fontSize: 14,
    flex: 1,
  },
  securityDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 250, 242, 0.08)',
    marginVertical: 4,
  },
  securityText: {
    color: 'rgba(255, 250, 242, 0.7)',
    fontFamily: Fonts.regular,
    fontSize: 13,
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  declineBtn: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 250, 242, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  declineText: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 15,
  },
  connectBtn: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    backgroundColor: palette.brandRed,
    justifyContent: 'center',
    alignItems: 'center',
  },
  connectBtnDisabled: {
    opacity: 0.4,
  },
  connectText: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 15,
  },
});
