import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppListSkeleton } from '@/design/components/AppListSkeleton';
import { AppScreen } from '@/design/components/AppScreen';
import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { TabContentFade } from '@/design/components/TabContentFade';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { ToggleSwitch } from '@/features/profile/components/ToggleSwitch';
import { setConnectedPluginsSnapshot } from '@/services/plugins/connectedPluginsStore';
import { useNotification } from '@/shared/providers/NotificationProvider';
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

  const oauthParams = useLocalSearchParams<{
    oauthStatus?: string | string[];
    oauthSlug?: string | string[];
    oauthReason?: string | string[];
  }>();

  const handledOAuthKeyRef = useRef<string | null>(null);
  const { showError, showSuccess, showWarning } = useNotification();
  const [activeTab, setActiveTab] = useState<TabKey>('discover');
  const [catalog, setCatalog] = useState<readonly PluginCatalogItem[]>([]);
  const [connected, setConnected] = useState<readonly ConnectedPlugin[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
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

    setLoadError(null);

    try {
      const [catalogItems, connectedItems] = await Promise.all([
        fetchPluginCatalog(),
        fetchConnectedPlugins(),
      ]);

      setCatalog(catalogItems);
      setConnected(connectedItems);
      setConnectedPluginsSnapshot(connectedItems);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load connectors.';

      setLoadError(msg);
      showError('Connectors', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showError]);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  useEffect(() => {
    const rawStatus = Array.isArray(oauthParams.oauthStatus)
      ? oauthParams.oauthStatus[0]
      : oauthParams.oauthStatus;

    const rawSlug = Array.isArray(oauthParams.oauthSlug)
      ? oauthParams.oauthSlug[0]
      : oauthParams.oauthSlug;

    const rawReason = Array.isArray(oauthParams.oauthReason)
      ? oauthParams.oauthReason[0]
      : oauthParams.oauthReason;

    if (!rawStatus) {
      return;
    }

    const dedupeKey = `${rawStatus}:${rawSlug ?? ''}:${rawReason ?? ''}`;

    if (handledOAuthKeyRef.current === dedupeKey) {
      return;
    }

    handledOAuthKeyRef.current = dedupeKey;

    const label = rawSlug
      ? rawSlug
          .split('-')
          .map((part) => (part.length > 0 ? `${part[0]?.toUpperCase() ?? ''}${part.slice(1)}` : ''))
          .join(' ')
      : 'Connector';

    if (rawStatus === 'connected') {
      setSelectedPlugin(null);
      setActiveTab('connected');
      void loadData(true);
      showSuccess('Connected', `${label} is now connected to Otaku AI.`);
    } else {
      showError(
        'Sign-in failed',
        rawReason ? `Could not connect ${label} (${rawReason}).` : `Could not connect ${label}.`,
      );
    }

    router.setParams({
      oauthStatus: undefined,
      oauthSlug: undefined,
      oauthReason: undefined,
    });
  }, [
    loadData,
    oauthParams.oauthReason,
    oauthParams.oauthSlug,
    oauthParams.oauthStatus,
    router,
    showError,
    showSuccess,
  ]);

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
          const slug = parsed.searchParams.get('slug') ?? item.slug;
          const reason = parsed.searchParams.get('reason');
          const dedupeKey = `${status ?? ''}:${slug}:${reason ?? ''}`;

          if (handledOAuthKeyRef.current !== dedupeKey) {
            handledOAuthKeyRef.current = dedupeKey;

            if (status === 'connected') {
              setSelectedPlugin(null);
              await loadData(true);
              setActiveTab('connected');
              showSuccess('Connected', `${item.displayName} is now connected to Otaku AI.`);
            } else {
              showError(
                'Sign-in failed',
                reason
                  ? `Could not connect ${item.displayName} (${reason}).`
                  : `Could not connect ${item.displayName}.`,
              );
            }
          }
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to start OAuth sign-in.';

        showError('Sign-in unavailable', msg);
      } finally {
        setSubmitting(false);
        setBusySlug(null);
      }
    },
    [loadData, showError, showSuccess],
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
      showWarning('Invalid details', 'Please provide a valid name, slug, and https:// MCP URL.');

      return;
    }

    if (authMode !== 'none' && trimmedCredential.length === 0) {
      showWarning('Credential required', 'Paste your API key or token to connect.');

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
      showSuccess('Connected', `${displayName} is now connected to Otaku AI.`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not connect plugin.';

      showError('Connection failed', msg);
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
    showError,
    showSuccess,
    showWarning,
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

        showError('Update failed', msg);
      } finally {
        setBusySlug(null);
      }
    },
    [loadData, showError],
  );

  const handleSync = useCallback(
    async (plugin: ConnectedPlugin) => {
      setBusySlug(plugin.id);

      try {
        const res = await syncConnectedPlugin(plugin.id);

        await loadData(true);

        if (res.driftDetected) {
          showWarning(
            'Schema change detected',
            `${plugin.displayName} updated its tools and was paused for safety. Toggle it on to approve.`,
          );
        } else {
          showSuccess('Synced', `${plugin.displayName} synced ${res.plugin.tools.length} tools.`);
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Sync failed.';

        showError('Sync failed', msg);
      } finally {
        setBusySlug(null);
      }
    },
    [loadData, showError, showSuccess, showWarning],
  );

  const handleDisconnect = useCallback(
    (plugin: ConnectedPlugin) => {
      Alert.alert(
        `Disconnect ${plugin.displayName}?`,
        'This revokes its encrypted credential and removes its tools from Otaku AI.',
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
                  showSuccess('Disconnected', `${plugin.displayName} was removed from Otaku AI.`);
                } catch (error) {
                  const msg = error instanceof Error ? error.message : 'Disconnect failed.';

                  showError('Disconnect failed', msg);
                } finally {
                  setBusySlug(null);
                }
              })();
            },
          },
        ],
      );
    },
    [loadData, showError, showSuccess],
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
        key={`plugins-scroll:${activeTab}`}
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
          <AppText style={styles.heroTitle}>Connectors</AppText>
          <AppText style={styles.heroSubtitle}>
            Connect Notion, PayBox, Google Sheets & more — credentials stay encrypted and private.
          </AppText>
        </View>

        {loading ? (
          <AppListSkeleton rows={5} rowHeight={72} borderRadius={18} />
        ) : activeTab === 'discover' ? (
          <TabContentFade key="plugins-tab:discover">
          {groupedCatalog.length === 0 ? (
            <AppSquircle
              borderRadius={22}
              borderSmoothing={1}
              backgroundColor="#202020"
              borderWidth={1}
              borderColor="rgba(255,255,255,0.06)"
              style={styles.emptyCard}
            >
              <Ionicons
                name={loadError ? 'cloud-offline-outline' : 'extension-puzzle-outline'}
                size={30}
                color="rgba(255,255,255,0.45)"
              />
              <AppText style={styles.emptyTitle}>
                {loadError ? 'Unable to load connectors' : 'No connectors available'}
              </AppText>
              <AppText style={styles.emptySubtitle}>
                {loadError ?? 'Pull down to refresh and check for available connectors.'}
              </AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Retry loading connectors"
                onPress={() => {
                  void loadData(false);
                }}
                style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
              >
                <AppText style={styles.primaryButtonText}>Try Again</AppText>
              </Pressable>
            </AppSquircle>
          ) : (
            groupedCatalog.map((section, sectionIndex) => (
              <Animated.View
                key={section.key}
                entering={FadeInDown.delay(Math.min(sectionIndex, 4) * 55).duration(170)}
                style={styles.section}
              >
                <View style={styles.sectionHeader}>
                  <AppText style={styles.sectionTitle}>{section.label}</AppText>
                </View>

                <AppSquircle
                  borderRadius={22}
                  borderSmoothing={1}
                  backgroundColor="#202020"
                  borderWidth={1}
                  borderColor="rgba(255,255,255,0.06)"
                  style={styles.sectionCard}
                >
                  {section.items.map((item, itemIndex) => {
                    const isConnected = connectedBySlug.has(item.slug);
                    const isBusy = busySlug === item.slug;
                    const isLast = itemIndex === section.items.length - 1;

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
                        style={({ pressed }) => [
                          styles.pluginRow,
                          !isLast && styles.pluginRowDivider,
                          pressed && styles.rowPressed,
                        ]}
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
                            <View style={styles.addBadge}>
                              <Ionicons name="add" size={20} color="#FFFFFF" />
                            </View>
                          )}
                        </View>
                      </Pressable>
                    );
                  })}
                </AppSquircle>
              </Animated.View>
            ))
          )}
          </TabContentFade>
        ) : (
          <TabContentFade key="plugins-tab:connected">
          {connected.length === 0 ? (
          <AppSquircle
            borderRadius={22}
            borderSmoothing={1}
            backgroundColor="#202020"
            borderWidth={1}
            borderColor="rgba(255,255,255,0.06)"
            style={styles.emptyCard}
          >
            <Ionicons name="extension-puzzle-outline" size={32} color="rgba(255,255,255,0.4)" />
            <AppText style={styles.emptyTitle}>No connectors yet</AppText>
            <AppText style={styles.emptySubtitle}>
              Tap Discover to connect Notion, PayBox, Google Sheets, Birdeye, or your own MCP server.
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Browse Connectors"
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
                    borderRadius={22}
                    borderSmoothing={1}
                    backgroundColor="#202020"
                    borderWidth={1}
                    borderColor="rgba(255,255,255,0.06)"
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
                          {plugin.gatewayMode === 't3n' ? 'Encrypted' : 'Direct HTTPS'}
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
          </TabContentFade>
        )}
      </ScrollView>

      {/* Connect Bottom Sheet */}
      <Modal
        visible={selectedPlugin !== null}
        transparent
        animationType="slide"
        onRequestClose={closeConnectModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss connect sheet"
            onPress={closeConnectModal}
            style={styles.modalBackdropDismiss}
          />
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom + 20, 32) }]}>
            <View style={styles.sheetHandle} />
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
                    <View style={styles.modalTitleCopy}>
                      <AppText numberOfLines={1} style={styles.modalTitle}>
                        Connect {selectedPlugin.displayName}
                      </AppText>
                      <AppText style={styles.modalProvider}>
                        Credentials stay encrypted & private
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

                {selectedPlugin.signInMethods.includes('api_key') &&
                selectedPlugin.slug !== 'notion' &&
                selectedPlugin.slug !== 'google-sheets' ? (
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
        </KeyboardAvoidingView>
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
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#252525',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarSpacer: {
    width: 44,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tabPill: {
    paddingHorizontal: 16,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    color: 'rgba(255,255,255,0.45)',
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    lineHeight: 18,
  },
  tabLabelActive: {
    color: '#1A1A1A',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  hero: {
    marginTop: 8,
    marginBottom: 20,
    paddingHorizontal: 2,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.displaySemibold,
    fontSize: 26,
    lineHeight: 32,
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.52)',
    fontFamily: Fonts.displayRegular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 5,
  },
  centered: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  sectionTitle: {
    color: 'rgba(255,255,255,0.55)',
    fontFamily: Fonts.displayMedium,
    fontSize: 13,
    letterSpacing: 0.2,
  },
  sectionCard: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pluginRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingVertical: 10,
    paddingHorizontal: 4,
    gap: 12,
  },
  pluginRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  rowPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.96 }],
  },
  // Concentric geometry: outer card 22 = inner iconBox 12 + inset 10; pure-white 1px image outline
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pluginIcon: {
    width: 26,
    height: 26,
  },
  pluginMeta: {
    flex: 1,
    gap: 2,
  },
  pluginName: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 15.5,
    lineHeight: 20,
  },
  pluginDescription: {
    color: 'rgba(255,255,255,0.48)',
    fontFamily: Fonts.displayRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  actionSlot: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectedBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(61, 214, 140, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.displaySemibold,
    fontSize: 16,
  },
  emptySubtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontFamily: Fonts.displayRegular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  connectedList: {
    gap: 10,
  },
  connectedCard: {
    padding: 14,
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
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
  },
  driftText: {
    color: '#FBBF24',
    fontFamily: Fonts.displayRegular,
    fontSize: 12.5,
    flex: 1,
  },
  connectedActions: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  secondaryChipText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 13.5,
  },
  dangerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 107, 110, 0.12)',
  },
  dangerChipText: {
    color: '#FF6B6E',
    fontFamily: Fonts.displayMedium,
    fontSize: 13.5,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  modalBackdropDismiss: {
    flex: 1,
  },
  modalSheet: {
    backgroundColor: '#202020',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 14,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 18,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignSelf: 'center',
    marginBottom: 4,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalTitleGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalTitleCopy: {
    flex: 1,
    gap: 2,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.displaySemibold,
    fontSize: 17.5,
  },
  modalProvider: {
    color: 'rgba(255,255,255,0.48)',
    fontFamily: Fonts.displayRegular,
    fontSize: 12.5,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDescription: {
    color: 'rgba(255,255,255,0.68)',
    fontFamily: Fonts.displayRegular,
    fontSize: 13.5,
    lineHeight: 20,
  },
  formBlock: {
    gap: 10,
  },
  orDivider: {
    color: 'rgba(255,255,255,0.45)',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    textAlign: 'center',
    marginVertical: 2,
  },
  input: {
    backgroundColor: '#171717',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 48,
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 14.5,
  },
  primaryButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    minHeight: 48,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#111111',
    fontFamily: Fonts.displaySemibold,
    fontSize: 15,
  },
  secondaryButton: {
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderRadius: 14,
    minHeight: 48,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 14.5,
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.96 }],
  },
  disabled: {
    opacity: 0.5,
  },
});
