import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { DappRequestMethod } from '@/shared/dapp/dappRequestStore';
import { useSecureScreen } from '@/shared/hooks/useSecureScreen';
import { useTranslation } from '@/shared/hooks/useTranslation';

import { useDappSignRequest } from '../hooks/useDappSignRequest';

function formatSol(value: number): string {
  const sign = value > 0 ? '+' : '';

  return `${sign}${value.toFixed(6)} SOL`;
}

function shortenAddress(address: string): string {
  if (address.length <= 12) {
    return address;
  }

  return `${address.slice(0, 6)}...${address.slice(-6)}`;
}

function SiwsRow({ label, value }: { label: string; value?: string }) {
  if (!value) {
    return null;
  }

  return (
    <View style={styles.siwsRow}>
      <AppText style={styles.siwsLabel}>{label}</AppText>
      <AppText style={styles.siwsValue} numberOfLines={2}>
        {value}
      </AppText>
    </View>
  );
}

export const SignRequestModal = memo(function SignRequestModal() {
  useSecureScreen();

  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [showRawSiws, setShowRawSiws] = useState(false);

  const { domain, requestId, method, payload } = useLocalSearchParams<{
    domain?: string;
    requestId?: string;
    method?: string;
    payload?: string;
  }>();

  // SAFETY: `method` originates from our fixed `DappRequestMethod` union.
  const requestMethod = (method ?? 'signTransaction') as DappRequestMethod;
  const displayDomain = domain ?? 'dApp';

  const {
    isLoading,
    isSigning,
    error,
    blockingError,
    preview,
    transactionCount,
    messageText,
    isSiwsRequest,
    siwsInspection,
    transport,
    verifyInfo,
    approve,
    reject,
  } = useDappSignRequest({
    requestId: Number(requestId ?? '0'),
    origin: displayDomain,
    method: requestMethod,
    payload: payload ?? '{}',
  });

  const isOffchainMessage =
    requestMethod === 'signMessage' ||
    requestMethod === 'signIn' ||
    requestMethod === 'wcSessionAuthenticate';

  const isHardBlocked =
    blockingError !== null ||
    verifyInfo?.isScam === true ||
    verifyInfo?.verifyValidation === 'INVALID';

  const isBusy = isLoading || isSigning;
  const siwsParsed = siwsInspection?.parsed ?? null;

  const isOriginVerified =
    !isHardBlocked &&
    (verifyInfo?.isLocallyVerifiedHttpsOrigin === true ||
      verifyInfo?.verifyValidation === 'VALID' ||
      siwsInspection?.riskLevel === 'verified');

  const handleApprove = useCallback(() => {
    void approve().then((didFinish) => {
      if (didFinish) {
        router.back();
      }
    });
  }, [approve]);

  const handleReject = useCallback(() => {
    reject();
    router.back();
  }, [reject]);

  const headerTitle = isSiwsRequest
    ? t('dappUi.signInWithOtaku')
    : isOffchainMessage
      ? t('dappUi.signMessage')
      : t('dappUi.approveTransaction');

  const approveLabel = isHardBlocked
    ? t('dappUi.blocked')
    : isSiwsRequest
      ? t('dappUi.signIn')
      : t('dappUi.approve');

  return (
    <AppScreen edges={[]} style={[styles.container, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.iconCircle}>
            <Ionicons
              name={
                isHardBlocked
                  ? 'warning-outline'
                  : isSiwsRequest
                    ? 'shield-checkmark-outline'
                    : isOffchainMessage
                      ? 'document-text-outline'
                      : 'swap-horizontal-outline'
              }
              size={32}
              color={isHardBlocked ? '#F87171' : palette.sand}
            />
          </View>

          <View style={styles.transportPill}>
            <AppText style={styles.transportText}>
              {transport === 'mwa'
                ? 'SOLANA MOBILE (MWA 2.0)'
                : transport === 'walletconnect'
                  ? 'WALLETCONNECT V2'
                  : 'SOLANA WALLET STANDARD'}
            </AppText>
          </View>

          <AppText style={styles.title}>{headerTitle}</AppText>
          <AppText style={[styles.domainText, isHardBlocked && styles.domainDangerText]}>
            {verifyInfo?.dappName || displayDomain}
          </AppText>

          <View
            style={[
              styles.verifyBadge,
              isHardBlocked
                ? styles.verifyBadgeDanger
                : isOriginVerified
                  ? styles.verifyBadgeVerified
                  : styles.verifyBadgeWarn,
            ]}
          >
            <Ionicons
              name={
                isHardBlocked
                  ? 'alert-circle'
                  : isOriginVerified
                    ? 'shield-checkmark'
                    : 'help-circle-outline'
              }
              size={14}
              color={isHardBlocked ? '#F87171' : isOriginVerified ? '#4ADE80' : '#FBBF24'}
            />
            <AppText
              style={[
                styles.verifyBadgeText,
                { color: isHardBlocked ? '#F87171' : isOriginVerified ? '#4ADE80' : '#FBBF24' },
              ]}
            >
              {isHardBlocked
                ? t('dappUi.securityAlertBlocked')
                : isOriginVerified
                  ? transport === 'mwa' && verifyInfo?.callingPackage
                    ? `Verified Android App (${verifyInfo.callingPackage})`
                    : t('dappUi.verifiedDomain')
                  : transport === 'mwa' && verifyInfo?.associationSource === 'local-browser'
                    ? 'Local Browser (MWA 2.0)'
                    : t('dappUi.unverifiedOrigin')}
            </AppText>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <AppText style={styles.cardHeader}>
              {isSiwsRequest
                ? t('dappUi.siwsDetails')
                : isOffchainMessage
                  ? t('dappUi.messageContent')
                  : t('dappUi.transactionPreview')}
            </AppText>

            {isSiwsRequest && siwsParsed && messageText ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowRawSiws((prev) => !prev)}
              >
                <AppText style={styles.toggleRawText}>
                  {showRawSiws ? t('dappUi.structuredView') : t('dappUi.rawMessage')}
                </AppText>
              </Pressable>
            ) : null}
          </View>

          {blockingError !== null ? (
            <View style={styles.dangerBox}>
              <Ionicons name="alert-circle" size={18} color="#F87171" />
              <AppText style={styles.dangerBoxText}>{blockingError}</AppText>
            </View>
          ) : null}

          {blockingError === null &&
          siwsInspection?.warnings &&
          siwsInspection.warnings.length > 0 ? (
            <View style={styles.warnBox}>
              <Ionicons name="information-circle-outline" size={18} color="#FBBF24" />
              <AppText style={styles.warnBoxText}>{siwsInspection.warnings[0]}</AppText>
            </View>
          ) : null}

          {isLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={palette.sand} />
              <AppText style={styles.previewText}>{t('dappUi.simulatingTx')}</AppText>
            </View>
          ) : (
            <ScrollView style={styles.previewScroll} showsVerticalScrollIndicator>
              {isSiwsRequest && siwsParsed && !showRawSiws ? (
                <View style={styles.siwsList}>
                  {siwsParsed.statement ? (
                    <AppText style={styles.siwsStatement}>{siwsParsed.statement}</AppText>
                  ) : null}
                  <SiwsRow label="Domain" value={siwsParsed.domain} />
                  <SiwsRow label="Account" value={shortenAddress(siwsParsed.address)} />
                  <SiwsRow label="URI" value={siwsParsed.uri} />
                  <SiwsRow label="Chain ID" value={siwsParsed.chainId} />
                  <SiwsRow label="Nonce" value={siwsParsed.nonce} />
                  <SiwsRow label="Issued At" value={siwsParsed.issuedAt} />
                  <SiwsRow label="Expires" value={siwsParsed.expirationTime} />
                </View>
              ) : isOffchainMessage ? (
                <AppText style={styles.previewText}>{messageText ?? ''}</AppText>
              ) : (
                <View>
                  {preview === null ? (
                    <AppText style={styles.previewText}>{t('dappUi.noPreview')}</AppText>
                  ) : (
                    <>
                      <AppText style={styles.previewText}>
                        {transactionCount > 1 ? `${transactionCount} transactions\n` : ''}
                        Estimate: {formatSol(preview.solChange)}
                      </AppText>
                      <AppText style={styles.previewSubtle}>
                        Network fee ≈ {formatSol(-preview.estimatedFeeSol)}
                      </AppText>
                      {preview.tokenDeltas.map((delta) => (
                        <AppText key={delta.mint} style={styles.previewText}>
                          {delta.direction === 'sent' ? '−' : '+'}
                          {delta.amount} {delta.mint.slice(0, 4)}…{delta.mint.slice(-4)}
                        </AppText>
                      ))}
                      {!preview.success ? (
                        <AppText style={styles.previewError}>
                          Simulation failed: {preview.error}
                        </AppText>
                      ) : null}
                    </>
                  )}
                </View>
              )}
            </ScrollView>
          )}

          {error !== null && error !== blockingError ? (
            <AppText style={styles.previewError}>{error}</AppText>
          ) : null}

          <View style={styles.securityRow}>
            <Ionicons name="lock-closed-outline" size={16} color="#4ADE80" />
            <AppText style={styles.securityText}>
              {isSiwsRequest
                ? t('dappUi.siwsSecurityNote')
                : t('dappUi.requiresAuthToSign')}
            </AppText>
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('dappUi.reject')}
            style={styles.rejectBtn}
            onPress={handleReject}
            disabled={isSigning}
          >
            <AppText style={styles.rejectText}>{t('dappUi.reject')}</AppText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Approve and sign"
            style={[styles.approveBtn, (isBusy || isHardBlocked) && styles.approveBtnDisabled]}
            onPress={handleApprove}
            disabled={isBusy || isHardBlocked}
          >
            {isSigning ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <AppText style={styles.approveText}>{approveLabel}</AppText>
            )}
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
    gap: 6,
    marginTop: 8,
  },
  iconCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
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
    fontSize: 23,
  },
  domainText: {
    color: '#4ADE80',
    fontFamily: Fonts.medium,
    fontSize: 15,
  },
  domainDangerText: {
    color: '#F87171',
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
  card: {
    maxHeight: 410,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 250, 242, 0.05)',
    borderWidth: 1,
    borderColor: '#333333',
    padding: 18,
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardHeader: {
    color: 'rgba(255, 250, 242, 0.45)',
    fontFamily: Fonts.medium,
    fontSize: 11,
    letterSpacing: 1,
  },
  toggleRawText: {
    color: palette.brandRed,
    fontFamily: Fonts.medium,
    fontSize: 12,
  },
  dangerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(248, 113, 113, 0.14)',
  },
  dangerBoxText: {
    color: '#FCA5A5',
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  warnBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
  },
  warnBoxText: {
    color: '#FDE68A',
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  previewScroll: {
    maxHeight: 220,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderRadius: 12,
    padding: 12,
  },
  siwsList: {
    gap: 8,
  },
  siwsStatement: {
    color: palette.white,
    fontFamily: Fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 4,
  },
  siwsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  siwsLabel: {
    color: 'rgba(255, 250, 242, 0.45)',
    fontFamily: Fonts.regular,
    fontSize: 12,
    minWidth: 68,
  },
  siwsValue: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 12,
    flex: 1,
    textAlign: 'right',
  },
  previewText: {
    color: palette.sand,
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  previewSubtle: {
    color: 'rgba(255, 250, 242, 0.55)',
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  previewError: {
    color: '#F87171',
    fontFamily: Fonts.regular,
    fontSize: 13,
    marginTop: 4,
  },
  securityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  securityText: {
    color: '#4ADE80',
    fontFamily: Fonts.regular,
    fontSize: 12,
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  rejectBtn: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 250, 242, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rejectText: {
    color: palette.sand,
    fontFamily: Fonts.medium,
    fontSize: 15,
  },
  approveBtn: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    backgroundColor: palette.brandRed,
    justifyContent: 'center',
    alignItems: 'center',
  },
  approveBtnDisabled: {
    opacity: 0.45,
  },
  approveText: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 15,
  },
});
