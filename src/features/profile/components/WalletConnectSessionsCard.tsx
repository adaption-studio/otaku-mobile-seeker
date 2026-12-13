import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import {
  dappPermissionsService,
  type DappOriginPermission,
} from '@/services/dapp';
import {
  mwaService,
  type ActiveMwaSessionSummary,
} from '@/services/mwa';
import {
  walletConnectService,
  type ActiveWcSessionSummary,
} from '@/services/walletconnect';

export const WalletConnectSessionsCard = memo(function WalletConnectSessionsCard() {
  const [sessions, setSessions] = useState<ActiveWcSessionSummary[]>(() =>
    walletConnectService.getActiveSessionSummaries()
  );

  const [mwaSessions, setMwaSessions] = useState<ActiveMwaSessionSummary[]>(() =>
    mwaService.getActiveSessionSummaries()
  );

  const [browserPermissions, setBrowserPermissions] = useState<DappOriginPermission[]>(() =>
    dappPermissionsService.getActivePermissionsSnapshot()
  );

  useEffect(() => {
    setSessions(walletConnectService.getActiveSessionSummaries());
    setMwaSessions(mwaService.getActiveSessionSummaries());

    const syncBrowserPermissions = async () => {
      try {
        await dappPermissionsService.ensureLoaded();
        setBrowserPermissions(dappPermissionsService.getActivePermissionsSnapshot());
      } catch (err: unknown) {
        console.error('[WalletConnectSessionsCard] Failed reading browser permissions:', err);
      }
    };

    void syncBrowserPermissions();

    const unsubWc = walletConnectService.subscribe(() => {
      setSessions(walletConnectService.getActiveSessionSummaries());
    });

    const unsubMwa = mwaService.subscribe(() => {
      setMwaSessions(mwaService.getActiveSessionSummaries());
    });

    const unsubPerms = dappPermissionsService.subscribe(() => {
      setBrowserPermissions(dappPermissionsService.getActivePermissionsSnapshot());
    });

    return () => {
      unsubWc();
      unsubMwa();
      unsubPerms();
    };
  }, []);

  const handleOpenScanner = useCallback(() => {
    // SAFETY: Dynamic Expo Router route for WalletConnect QR scanner modal.
    router.push('/dapp/scan' as never);
  }, []);

  const handleDisconnect = useCallback((topic: string) => {
    void walletConnectService.disconnectSession(topic);
  }, []);

  const handleRevokeMwa = useCallback((identityKey: string) => {
    void mwaService.revokeDapp(identityKey);
  }, []);

  const handleRevokeBrowserOrigin = useCallback((origin: string) => {
    void dappPermissionsService.revokePermission(origin);
  }, []);

  const totalActive = sessions.length + mwaSessions.length + browserPermissions.length;

  return (
    <AppSquircle
      borderRadius={20}
      borderSmoothing={1}
      backgroundColor="#222222"
      borderWidth={1}
      borderColor="rgba(255, 255, 255, 0.05)"
      style={styles.card}
    >
      <View style={styles.headerRow}>
        <View style={styles.titleCol}>
          <AppText style={styles.title}>Sign In With Otaku</AppText>
          <AppText style={styles.subtitle}>
            MWA 2.0, WalletConnect v2 &amp; SIWS ({totalActive} active)
          </AppText>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scan WalletConnect QR"
          style={styles.scanBtn}
          onPress={handleOpenScanner}
        >
          <Ionicons name="qr-code-outline" size={16} color="#FFFFFF" />
          <AppText style={styles.scanBtnText}>Connect</AppText>
        </Pressable>
      </View>

      {totalActive > 0 ? (
        <View style={styles.sessionList}>
          {mwaSessions.map((mwa) => (
            <View key={`mwa:${mwa.identityKey}`} style={styles.sessionRow}>
              <View style={styles.sessionMeta}>
                <View style={styles.sessionNameRow}>
                  <AppText style={styles.sessionName} numberOfLines={1}>
                    {mwa.name}
                  </AppText>
                  <Ionicons
                    name={
                      mwa.verifyValidation === 'VALID'
                        ? 'shield-checkmark'
                        : 'phone-portrait-outline'
                    }
                    size={14}
                    color={
                      mwa.verifyValidation === 'VALID'
                        ? '#4ADE80'
                        : 'rgba(255,255,255,0.45)'
                    }
                  />
                </View>
                <AppText style={styles.sessionHost} numberOfLines={1}>
                  {`${mwa.hostname} • MWA 2.0`}
                </AppText>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Revoke ${mwa.name}`}
                style={styles.disconnectBtn}
                onPress={() => handleRevokeMwa(mwa.identityKey)}
              >
                <AppText style={styles.disconnectText}>Revoke</AppText>
              </Pressable>
            </View>
          ))}

          {browserPermissions.map((perm) => (
            <View key={`browser:${perm.origin}`} style={styles.sessionRow}>
              <View style={styles.sessionMeta}>
                <View style={styles.sessionNameRow}>
                  <AppText style={styles.sessionName} numberOfLines={1}>
                    {perm.hostname}
                  </AppText>
                  <Ionicons name="shield-checkmark" size={14} color="#4ADE80" />
                </View>
                <AppText style={styles.sessionHost} numberOfLines={1}>
                  {`${perm.origin} • In-App Browser`}
                </AppText>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Revoke ${perm.hostname}`}
                style={styles.disconnectBtn}
                onPress={() => handleRevokeBrowserOrigin(perm.origin)}
              >
                <AppText style={styles.disconnectText}>Revoke</AppText>
              </Pressable>
            </View>
          ))}

          {sessions.map((session) => (
            <View key={session.topic} style={styles.sessionRow}>
              <View style={styles.sessionMeta}>
                <View style={styles.sessionNameRow}>
                  <AppText style={styles.sessionName} numberOfLines={1}>
                    {session.name}
                  </AppText>
                  <Ionicons
                    name={
                      session.verifyValidation === 'VALID'
                        ? 'shield-checkmark'
                        : 'globe-outline'
                    }
                    size={14}
                    color={session.verifyValidation === 'VALID' ? '#4ADE80' : 'rgba(255,255,255,0.45)'}
                  />
                </View>
                <AppText style={styles.sessionHost} numberOfLines={1}>
                  {session.hostname}
                </AppText>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Disconnect ${session.name}`}
                style={styles.disconnectBtn}
                onPress={() => handleDisconnect(session.topic)}
              >
                <AppText style={styles.disconnectText}>Disconnect</AppText>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </AppSquircle>
  );
});

const styles = StyleSheet.create({
  card: {
    padding: 18,
    marginBottom: 12,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleCol: {
    flex: 1,
    gap: 3,
  },
  title: {
    color: palette.white,
    fontFamily: Fonts.medium,
    fontSize: 15,
    lineHeight: 20,
  },
  subtitle: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  scanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: palette.brandRed,
  },
  scanBtnText: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 13,
  },
  sessionList: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
    paddingTop: 12,
    gap: 10,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sessionMeta: {
    flex: 1,
    gap: 2,
  },
  sessionNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sessionName: {
    color: palette.white,
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  sessionHost: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontFamily: Fonts.regular,
    fontSize: 12,
  },
  disconnectBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(248, 113, 113, 0.14)',
  },
  disconnectText: {
    color: '#F87171',
    fontFamily: Fonts.medium,
    fontSize: 12,
  },
});
