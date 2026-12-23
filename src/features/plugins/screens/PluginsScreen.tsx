import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { ToggleSwitch } from '@/features/profile/components/ToggleSwitch';
import { setConnectedPluginsSnapshot } from '@/services/plugins/connectedPluginsStore';
import {
  connectPluginWithCredential,
  disconnectConnectedPlugin,
  fetchConnectedPlugins,
  fetchPluginCatalog,
  startPluginOAuth,
  syncConnectedPlugin,
  updateConnectedPlugin,
  type ConnectedPlugin,
  type PluginAuthMode,
  type PluginCatalogItem,
  type PluginCategory,
} from '@/services/plugins/pluginApi';

type TabKey = 'discover' | 'connected';

const OAUTH_RETURN_URI = 'otakufinance://plugins/oauth-callback';

const CATEGORY_ORDER: readonly { key: PluginCategory; label: string }[] = [
  { key: 'productivity', label: 'Productivity & Notes' },
  { key: 'payments', label: 'Payments & Commerce' },
  { key: 'analytics', label: 'On-Chain & DeFi Data' },
  { key: 'custom', label: 'Custom MCP' },
];

export function PluginsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>('discover');
  const [catalog, setCatalog] = useState<readonly PluginCatalogItem[]>([]);
  const [connected, setConnected] = useState<readonly ConnectedPlugin[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busySlug, setBusySlug] = useState<string | null>(null);

  // Connect modal state
  const [selectedPlugin, setSelectedPlugin] = useState<PluginCatalogItem | null>(null);
  const [customSlug, setCustomSlug] = useState('');
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customAuthMode, setCustomAuthMode] = useState<PluginAuthMode>('bearer');
  const [credential, setCredential] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const [catalogItems, connectedItems] = await Promise.all([
        fetchPluginCatalog(),
        fetchConnectedPlugins(),
      ]);

      setCatalog(catalogItems);
      setConnected(connectedItems);
      setConnectedPluginsSnapshot(connectedItems);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load plugins.';
      Alert.alert('Connectors', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const connectedBySlug = useMemo(() => {
    const map = new Map<string, ConnectedPlugin>();

    for (const item of connected) {
      map.set(item.slug, item);
    }

    return map;
  }, [connected]);

  const groupedCatalog = useMemo(() => {
    const sections: Array<{
      readonly key: PluginCategory;
      readonly label: string;
      readonly items: readonly PluginCatalogItem[];
    }> = [];

    for (const section of CATEGORY_ORDER) {
      const items = catalog.filter((item) => item.category === section.key);

      if (items.length > 0) {
        sections.push({ key: section.key, label: section.label, items });
      }
    }

    return sections;
  }, [catalog]);

  const openConnectModal = useCallback((item: PluginCatalogItem) => {
    setSelectedPlugin(item);
    setCredential('');

    if (item.slug === 'custom-mcp') {
      setCustomSlug('');
      setCustomName('');
      setCustomUrl('https://');
      setCustomAuthMode('bearer');
    } else {
      setCustomSlug(item.slug);
      setCustomName(item.displayName);
      setCustomUrl(item.defaultMcpUrl);
      setCustomAuthMode(item.authMode);
    }
  }, []);

  const closeConnectModal = useCallback(() => {
    if (submitting) {
      return;
    }

    setSelectedPlugin(null);
    setCredential('');
  }, [submitting]);

  const handleOAuthConnect = useCallback(
    async (item: PluginCatalogItem) => {
      setSubmitting(true);
      setBusySlug(item.slug);

      try {
        const started = await startPluginOAuth(item.slug, OAUTH_RETURN_URI);

        const result = await WebBrowser.openAuthSessionAsync(
          started.authorizeUrl,
          OAUTH_RETURN_URI,
        );

        if (result.type === 'success' && result.url) {
          const parsed = new URL(result.url);
          const status = parsed.searchParams.get('status');
          const reason = parsed.searchParams.get('reason');

          if (status === 'connected') {
            setSelectedPlugin(null);
            await loadData(true);
            setActiveTab('connected');
            Alert.alert('Connected', `${item.displayName} is now connected to Otaku AI.`);
          } else {
            Alert.alert(
              'Sign-in failed',
              reason ? `Could not connect ${item.displayName} (${reason}).` : `Could not connect ${item.displayName}.`,
            );
          }
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to start OAuth sign-in.';
        Alert.alert('Sign-in unavailable', msg);
      } finally {
        setSubmitting(false);
        setBusySlug(null);
      }
    },
    [loadData],
  );

  const handleApiKeyConnect = useCallback(async () => {
    if (!selectedPlugin) {
      return;
    }

    const isCustom = selectedPlugin.slug === 'custom-mcp';
    const slug = (isCustom ? customSlug : selectedPlugin.slug).trim().toLowerCase();
    const displayName = (isCustom ? customName : selectedPlugin.displayName).trim();
    const mcpUrl = (isCustom ? customUrl : selectedPlugin.defaultMcpUrl).trim();
    const authMode = isCustom ? customAuthMode : selectedPlugin.authMode;
    const trimmedCredential = credential.trim();

    if (!slug || !displayName || !mcpUrl.startsWith('https://')) {
      Alert.alert('Invalid details', 'Please provide a valid name, slug, and https:// MCP URL.');

      return;
    }

    if (authMode !== 'none' && trimmedCredential.length === 0) {
      Alert.alert('Credential required', 'Paste your API key or token to connect.');

      return;
    }

    setSubmitting(true);
    setBusySlug(slug);

    try {
      await connectPluginWithCredential({
        slug,
        displayName,
        mcpUrl,
        authMode,
        authHeaderName: selectedPlugin.authHeaderName,
        credential: authMode === 'none' ? undefined : trimmedCredential,
      });

      setSelectedPlugin(null);
      setCredential('');
      await loadData(true);
      setActiveTab('connected');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not connect plugin.';
      Alert.alert('Connection failed', msg);
    } finally {
      setSubmitting(false);
      setBusySlug(null);
    }
  }, [
    selectedPlugin,
    customSlug,
    customName,
    customUrl,
    customAuthMode,
    credential,
    loadData,
  ]);

  const handleToggleEnabled = useCallback(
    async (plugin: ConnectedPlugin, nextEnabled: boolean) => {
      setBusySlug(plugin.id);

      try {
        await updateConnectedPlugin(plugin.id, {
          enabled: nextEnabled,
          approveDrift: plugin.status === 'drift_detected' && nextEnabled ? true : undefined,
        });
        await loadData(true);
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Could not update plugin.';
        Alert.alert('Update failed', msg);
      } finally {
        setBusySlug(null);
      }
    },
    [loadData],
  );

  const handleSync = useCallback(
    async (plugin: ConnectedPlugin) => {
      setBusySlug(plugin.id);

      try {
        const res = await syncConnectedPlugin(plugin.id);
        await loadData(true);
        Alert.alert(
          res.driftDetected ? 'Schema change detected' : 'Synced',
          res.driftDetected
            ? `${plugin.displayName} updated its tools and was paused for safety. Toggle it on to approve.`
            : `${plugin.displayName} synced ${res.plugin.tools.length} tools.`,
        );
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Sync failed.';
        Alert.alert('Sync failed', msg);
      } finally {
        setBusySlug(null);
      }
    },
    [loadData],
  );

  const handleDisconnect = useCallback(
    (plugin: ConnectedPlugin) => {
      Alert.alert(
        `Disconnect ${plugin.displayName}?`,
        'This revokes its sealed Terminal 3 TEE credential and removes its tools from Otaku AI.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Disconnect',
            style: 'destructive',
            onPress: () => {
              void (async () => {
                setBusySlug(plugin.id);

                try {
                  await disconnectConnectedPlugin(plugin.id);
                  await loadData(true);
                } catch (error) {
                  const msg = error instanceof Error ? error.message : 'Disconnect failed.';
                  Alert.alert('Error', msg);
                } finally {
                  setBusySlug(null);
                }
              })();
            },
          },
        ],
      );
    },
    [loadData],
  );

  return (
    <AppScreen edges={[]} style={[styles.safeArea, { paddingTop: insets.top + 10 }]}>
      {/* Top navigation & Otaku squircle pill tabs */}
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </Pressable>

        <View style={styles.tabRow}>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'discover' }}
            hitSlop={4}
            onPress={() => setActiveTab('discover')}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <AppSquircle
              borderRadius={16}
              borderSmoothing={1}
              backgroundColor={activeTab === 'discover' ? palette.white : '#252525'}
              style={styles.tabPill}
            >
              <AppText
                style={[styles.tabLabel, activeTab === 'discover' && styles.tabLabelActive]}
              >
                Discover
              </AppText>
            </AppSquircle>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'connected' }}
            hitSlop={4}
            onPress={() => setActiveTab('connected')}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <AppSquircle
              borderRadius={16}
              borderSmoothing={1}
              backgroundColor={activeTab === 'connected' ? palette.white : '#252525'}
              style={styles.tabPill}
            >
              <AppText
                style={[styles.tabLabel, activeTab === 'connected' && styles.tabLabelActive]}
              >
                Connectors{connected.length > 0 ? ` (${connected.length})` : ''}
              </AppText>
            </AppSquircle>
          </Pressable>
        </View>

        <View style={styles.topBarSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void loadData(true);
            }}
            tintColor="#FFFFFF"
          />
        }
      >
        {/* Hero Header */}
        <View style={styles.hero}>
          <AppText style={styles.heroTitle}>Customize your chats</AppText>
          <AppText style={styles.heroSubtitle}>
            Connect Notion, PayBox, Google Sheets & more — credentials stay sealed in Terminal 3 TEE.
          </AppText>
        </View>

        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator color="#FFFFFF" />
          </View>
        ) : activeTab === 'discover' ? (
          groupedCatalog.map((section) => (
            <View key={section.key} style={styles.section}>
              <View style={styles.sectionHeader}>
                <AppText style={styles.sectionTitle}>{section.label}</AppText>
                <Ionicons name="chevron-forward" size={14} color="rgba(255,255,255,0.45)" />
              </View>

              {section.items.map((item) => {
                const isConnected = connectedBySlug.has(item.slug);
                const isBusy = busySlug === item.slug;

                return (
                  <Pressable
                    key={item.slug}
                    accessibilityRole="button"
                    accessibilityLabel={`${isConnected ? 'Manage' : 'Connect'} ${item.displayName}`}
                    onPress={() => {
                      if (isConnected) {
                        setActiveTab('connected');
                      } else {
                        openConnectModal(item);
                      }
                    }}
                    style={({ pressed }) => [styles.pluginRow, pressed && styles.rowPressed]}
                  >
                    <View style={styles.iconBox}>
                      <Image
                        source={{ uri: item.iconDarkUrl }}
                        style={styles.pluginIcon}
                        contentFit="contain"
                      />
                    </View>

                    <View style={styles.pluginMeta}>
                      <AppText numberOfLines={1} style={styles.pluginName}>
                        {item.displayName}
                      </AppText>
                      <AppText numberOfLines={1} style={styles.pluginDescription}>
                        {item.description}
                      </AppText>
                    </View>

                    <View style={styles.actionSlot}>
                      {isBusy ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : isConnected ? (
                        <View style={styles.connectedBadge}>
                          <Ionicons name="checkmark" size={16} color="#3DD68C" />
                        </View>
                      ) : (
                        <Ionicons name="add" size={24} color="#FFFFFF" />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))
        ) : connected.length === 0 ? (
          <AppSquircle
            borderRadius={24}
            borderSmoothing={1}
            backgroundColor="#232326"
            borderWidth={StyleSheet.hairlineWidth}
            borderColor="rgba(255,255,255,0.08)"
            style={styles.emptyCard}
          >
            <Ionicons name="extension-puzzle-outline" size={34} color="rgba(255,255,255,0.4)" />
            <AppText style={styles.emptyTitle}>No connectors yet</AppText>
            <AppText style={styles.emptySubtitle}>
              Tap Discover to connect Notion, PayBox, Google Sheets, Birdeye, or your own MCP server.
            </AppText>
            <Pressable
              onPress={() => setActiveTab('discover')}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            >
              <AppText style={styles.primaryButtonText}>Browse Connectors</AppText>
            </Pressable>
          </AppSquircle>
        ) : (
          <View style={styles.connectedList}>
            {connected.map((plugin, index) => {
              const catalogMatch = catalog.find((c) => c.slug === plugin.slug);
              const isBusy = busySlug === plugin.id;

              return (
                <Animated.View
                  key={plugin.id}
                  entering={FadeInDown.delay(Math.min(index, 6) * 45).duration(170)}
                >
                  <AppSquircle
                    borderRadius={24}
                    borderSmoothing={1}
                    backgroundColor="#232326"
                    borderWidth={StyleSheet.hairlineWidth}
                    borderColor="rgba(255,255,255,0.09)"
                    style={styles.connectedCard}
                  >
                    <View style={styles.connectedTopRow}>
                      <View style={styles.iconBox}>
                        {catalogMatch ? (
                          <Image
                            source={{ uri: catalogMatch.iconDarkUrl }}
                            style={styles.pluginIcon}
                            contentFit="contain"
                          />
                        ) : (
                          <Ionicons name="extension-puzzle-outline" size={22} color="#FFFFFF" />
                        )}
                      </View>

                      <View style={styles.pluginMeta}>
                        <AppText style={styles.pluginName}>{plugin.displayName}</AppText>
                        <AppText style={styles.pluginDescription}>
                          {plugin.tools.length} tools ·{' '}
                          {plugin.gatewayMode === 't3n' ? 'Terminal 3 TEE' : 'Direct HTTPS'}
                        </AppText>
                      </View>

                      {isBusy ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <ToggleSwitch
                          value={plugin.enabled}
                          onValueChange={(val) => {
                            void handleToggleEnabled(plugin, val);
                          }}
                          accessibilityLabel={`Toggle ${plugin.displayName}`}
                        />
                      )}
                    </View>

                    {plugin.status === 'drift_detected' ? (
                      <View style={styles.driftBanner}>
                        <Ionicons name="warning-outline" size={16} color="#F59E0B" />
                        <AppText style={styles.driftText}>
                          Remote tool schema changed — toggle on to approve.
                        </AppText>
                      </View>
                    ) : null}

                    <View style={styles.connectedActions}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Sync tools for ${plugin.displayName}`}
                        hitSlop={6}
                        onPress={() => {
                          void handleSync(plugin);
                        }}
                        style={({ pressed }) => [styles.secondaryChip, pressed && styles.pressed]}
                      >
                        <Ionicons name="refresh-outline" size={15} color="#FFFFFF" />
                        <AppText style={styles.secondaryChipText}>Sync tools</AppText>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Disconnect ${plugin.displayName}`}
                        hitSlop={6}
                        onPress={() => handleDisconnect(plugin)}
                        style={({ pressed }) => [styles.dangerChip, pressed && styles.pressed]}
                      >
                        <Ionicons name="trash-outline" size={15} color="#FF6B6E" />
                        <AppText style={styles.dangerChipText}>Disconnect</AppText>
                      </Pressable>
                    </View>
                  </AppSquircle>
                </Animated.View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Connect Modal */}
      <Modal
        visible={selectedPlugin !== null}
        transparent
        animationType="slide"
        onRequestClose={closeConnectModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            {selectedPlugin ? (
              <>
                <View style={styles.modalHeader}>
                  <View style={styles.modalTitleGroup}>
                    <View style={styles.iconBox}>
                      <Image
                        source={{ uri: selectedPlugin.iconDarkUrl }}
                        style={styles.pluginIcon}
                        contentFit="contain"
                      />
                    </View>
                    <View>
                      <AppText style={styles.modalTitle}>
                        Connect {selectedPlugin.displayName}
                      </AppText>
                      <AppText style={styles.modalProvider}>
                        Sealed in Terminal 3 hardware TEE
                      </AppText>
                    </View>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close connect sheet"
                    hitSlop={6}
                    onPress={closeConnectModal}
                    style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
                  >
                    <Ionicons name="close" size={20} color="#FFFFFF" />
                  </Pressable>
                </View>

                <AppText style={styles.modalDescription}>{selectedPlugin.description}</AppText>

                {selectedPlugin.signInMethods.includes('oauth') ? (
                  <Pressable
                    disabled={submitting}
                    onPress={() => {
                      void handleOAuthConnect(selectedPlugin);
                    }}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      pressed && styles.pressed,
                      submitting && styles.disabled,
                    ]}
                  >
                    {submitting ? (
                      <ActivityIndicator size="small" color="#0A0A0C" />
                    ) : (
                      <AppText style={styles.primaryButtonText}>
                        Sign in with {selectedPlugin.provider}
                      </AppText>
                    )}
                  </Pressable>
                ) : null}

                {selectedPlugin.signInMethods.includes('api_key') ? (
                  <View style={styles.formBlock}>
                    {selectedPlugin.signInMethods.includes('oauth') ? (
                      <AppText style={styles.orDivider}>or connect with an API key</AppText>
                    ) : null}

                    {selectedPlugin.slug === 'custom-mcp' ? (
                      <>
                        <TextInput
                          value={customName}
                          onChangeText={setCustomName}
                          placeholder="Display name (e.g. My MCP)"
                          placeholderTextColor="rgba(255,255,255,0.35)"
                          style={styles.input}
                        />
                        <TextInput
                          value={customSlug}
                          onChangeText={setCustomSlug}
                          placeholder="Slug (e.g. my-mcp)"
                          placeholderTextColor="rgba(255,255,255,0.35)"
                          autoCapitalize="none"
                          style={styles.input}
                        />
                        <TextInput
                          value={customUrl}
                          onChangeText={setCustomUrl}
                          placeholder="https://your-mcp-server.com/mcp"
                          placeholderTextColor="rgba(255,255,255,0.35)"
                          autoCapitalize="none"
                          keyboardType="url"
                          style={styles.input}
                        />
                      </>
                    ) : null}

                    <TextInput
                      value={credential}
                      onChangeText={setCredential}
                      placeholder={selectedPlugin.credentialHint ?? 'Paste API key or Bearer token'}
                      placeholderTextColor="rgba(255,255,255,0.35)"
                      autoCapitalize="none"
                      autoCorrect={false}
                      secureTextEntry
                      style={styles.input}
                    />

                    <Pressable
                      disabled={submitting}
                      onPress={() => {
                        void handleApiKeyConnect();
                      }}
                      style={({ pressed }) => [
                        selectedPlugin.signInMethods.includes('oauth')
                          ? styles.secondaryButton
                          : styles.primaryButton,
                        pressed && styles.pressed,
                        submitting && styles.disabled,
                      ]}
                    >
                      <AppText
                        style={
                          selectedPlugin.signInMethods.includes('oauth')
                            ? styles.secondaryButtonText
                            : styles.primaryButtonText
                        }
                      >
                        {submitting ? 'Connecting…' : 'Connect with API Key'}
                      </AppText>
                    </Pressable>
                  </View>
                ) : null}
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#252525',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarSpacer: {
    width: 40,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tabPill: {
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  tabLabel: {
    color: 'rgba(255,255,255,0.40)',
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    lineHeight: 18,
  },
  tabLabelActive: {
    color: '#1A1A1A',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 40,
  },
  hero: {
    marginTop: 14,
    marginBottom: 24,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.semibold,
    fontSize: 28,
    lineHeight: 34,
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.6)',
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  centered: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  section: {
    marginBottom: 26,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 10,
  },
  sectionTitle: {
    color: 'rgba(255,255,255,0.68)',
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  pluginRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 14,
  },
  rowPressed: {
    opacity: 0.84,
    transform: [{ scale: 0.96 }],
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pluginIcon: {
    width: 28,
    height: 28,
  },
  pluginMeta: {
    flex: 1,
    gap: 2,
  },
  pluginName: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 16,
    lineHeight: 21,
  },
  pluginDescription: {
    color: 'rgba(255,255,255,0.55)',
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  actionSlot: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectedBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(61, 214, 140, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    padding: 28,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.semibold,
    fontSize: 17,
  },
  emptySubtitle: {
    color: 'rgba(255,255,255,0.55)',
    fontFamily: Fonts.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  connectedList: {
    gap: 12,
  },
  connectedCard: {
    padding: 14,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.09)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 6,
    gap: 12,
  },
  connectedTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  driftBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
  },
  driftText: {
    color: '#FBBF24',
    fontFamily: Fonts.regular,
    fontSize: 12,
    flex: 1,
  },
  connectedActions: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  secondaryChipText: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 13,
  },
  dangerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 107, 110, 0.12)',
  },
  dangerChipText: {
    color: '#FF6B6E',
    fontFamily: Fonts.medium,
    fontSize: 13,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#14151A',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 16,
    paddingBottom: 34,
    gap: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.1)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.semibold,
    fontSize: 18,
  },
  modalProvider: {
    color: 'rgba(255,255,255,0.5)',
    fontFamily: Fonts.regular,
    fontSize: 12,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDescription: {
    color: 'rgba(255,255,255,0.7)',
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  formBlock: {
    gap: 10,
  },
  orDivider: {
    color: 'rgba(255,255,255,0.45)',
    fontFamily: Fonts.regular,
    fontSize: 12,
    textAlign: 'center',
    marginVertical: 2,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontFamily: Fonts.regular,
    fontSize: 14,
  },
  primaryButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#0A0A0C',
    fontFamily: Fonts.semibold,
    fontSize: 15,
  },
  secondaryButton: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.96 }],
  },
  disabled: {
    opacity: 0.5,
  },
});
