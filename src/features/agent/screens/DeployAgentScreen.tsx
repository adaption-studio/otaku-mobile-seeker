import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { agentRepository } from '../data/agentRepository';
import { useNotification } from '@/shared/providers/NotificationProvider';

const BACK_ICON = require('@/assets/chatbot-screen/Icon Container.svg');

export const DeployAgentScreen = memo(function DeployAgentScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { showSuccess, showError } = useNotification();

  const [agentName, setAgentName] = useState('');
  const [instruction, setInstruction] = useState('');
  const [xAccounts, setXAccounts] = useState<string[]>(['']);
  const [walletAddresses, setWalletAddresses] = useState<string[]>(['']);
  const [isXExpanded, setIsXExpanded] = useState(true);
  const [isWalletsExpanded, setIsWalletsExpanded] = useState(true);
  const [isDeploying, setIsDeploying] = useState(false);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/ai');
    }
  }, [router]);

  const handleAddXAccount = useCallback(() => {
    setXAccounts((prev) => [...prev, '']);
  }, []);

  const handleUpdateXAccount = useCallback((index: number, val: string) => {
    setXAccounts((prev) => {
      const copy = [...prev];
      copy[index] = val;

      return copy;
    });
  }, []);

  const handleAddWallet = useCallback(() => {
    setWalletAddresses((prev) => [...prev, '']);
  }, []);

  const handleUpdateWallet = useCallback((index: number, val: string) => {
    setWalletAddresses((prev) => {
      const copy = [...prev];
      copy[index] = val;

      return copy;
    });
  }, []);

  const handleDeploy = useCallback(async () => {
    if (!agentName.trim()) {
      showError('Validation', 'Please enter a name for your agent');

      return;
    }

    if (!instruction.trim()) {
      showError('Validation', 'Please provide instructions for your agent');

      return;
    }

    setIsDeploying(true);

    try {
      const agent = await agentRepository.create({
        agentName: agentName.trim(),
        systemInstruction: instruction.trim(),
        watchWallets: walletAddresses.map((value) => value.trim()).filter((value) => value.length > 0),
        watchTwitter: xAccounts.map((value) => value.trim()).filter((value) => value.length > 0),
      });

      showSuccess('Agent Deployed', `"${agent.name}" is ${agent.deploymentLabel ?? agent.status}.`);
      // SAFETY: dynamic agent route pending Expo Router typegen
      router.replace(`/(app)/agent/${agent.id}` as never);
    } catch (err: unknown) {
      console.error(
        '[DeployAgent] Agent deployment error:',
        err instanceof Error ? err.message : String(err)
      );
      showError('Deployment Failed', err instanceof Error ? err.message : 'Could not deploy agent.');
    } finally {
      setIsDeploying(false);
    }
  }, [agentName, instruction, xAccounts, walletAddresses, showError, showSuccess, router]);

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Top Header */}
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={handleBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <Image source={BACK_ICON} style={styles.backImage} contentFit="contain" />
        </Pressable>
        <AppText style={styles.headerTitle}>Deploy Agent</AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Agent settings"
          style={({ pressed }) => [styles.headerSettingsButton, pressed && styles.pressed]}
        >
          <Ionicons name="settings-sharp" size={20} color="#888" />
        </Pressable>
      </View>

      <KeyboardAvoidingView style={styles.keyboardContainer} behavior="padding">
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 84 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.formContainer}>
            {/* Agent Name */}
            <View style={styles.fieldGroup}>
              <AppText style={styles.fieldLabel}>Name of Agent</AppText>
              <View style={styles.inputContainer}>
                <TextInput
                  value={agentName}
                  onChangeText={setAgentName}
                  placeholder="e.g. Alpha Hunter"
                  placeholderTextColor="#666"
                  style={styles.textInput}
                />
              </View>
            </View>

            {/* Instruction */}
            <View style={styles.fieldGroup}>
              <AppText style={styles.fieldLabel}>Instruction</AppText>
              <View style={[styles.inputContainer, styles.multilineContainer]}>
                <TextInput
                  value={instruction}
                  onChangeText={setInstruction}
                  placeholder="Describe how your agent behaves and what signals it should act on..."
                  placeholderTextColor="#666"
                  multiline={true}
                  numberOfLines={4}
                  style={[styles.textInput, styles.multilineInput]}
                />
              </View>
            </View>

            {/* X Accounts Section */}
            <View style={styles.fieldGroup}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isXExpanded }}
                onPress={() => setIsXExpanded((prev) => !prev)}
                style={({ pressed }) => [styles.collapsibleHeader, pressed && styles.pressed]}
              >
                <AppText style={styles.fieldLabel}>X account to monitor</AppText>
                <Ionicons
                  name={isXExpanded ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color="#939393"
                />
              </Pressable>

              {isXExpanded ? (
                <View style={styles.nestedInputs}>
                  {xAccounts.map((acc, idx) => (
                    <View key={`x-${idx}`} style={styles.inputContainer}>
                      <TextInput
                        value={acc}
                        onChangeText={(val) => handleUpdateXAccount(idx, val)}
                        placeholder="@username"
                        placeholderTextColor="#666"
                        style={styles.textInput}
                      />
                    </View>
                  ))}
                  <Pressable onPress={handleAddXAccount} style={styles.addButton}>
                    <AppText style={styles.addButtonText}>+ Add another</AppText>
                  </Pressable>
                </View>
              ) : null}
            </View>

            {/* Wallet Addresses Section */}
            <View style={styles.fieldGroup}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isWalletsExpanded }}
                onPress={() => setIsWalletsExpanded((prev) => !prev)}
                style={({ pressed }) => [styles.collapsibleHeader, pressed && styles.pressed]}
              >
                <AppText style={styles.fieldLabel}>Wallet address to follow</AppText>
                <Ionicons
                  name={isWalletsExpanded ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color="#939393"
                />
              </Pressable>

              {isWalletsExpanded ? (
                <View style={styles.nestedInputs}>
                  {walletAddresses.map((addr, idx) => (
                    <View key={`wallet-${idx}`} style={styles.inputContainer}>
                      <TextInput
                        value={addr}
                        onChangeText={(val) => handleUpdateWallet(idx, val)}
                        placeholder="Solana address..."
                        placeholderTextColor="#666"
                        style={styles.textInput}
                      />
                    </View>
                  ))}
                  <Pressable onPress={handleAddWallet} style={styles.addButton}>
                    <AppText style={styles.addButtonText}>+ Add another</AppText>
                  </Pressable>
                </View>
              ) : null}
            </View>
          </View>
        </ScrollView>

        {/* Static pinned Deploy Button at the bottom */}
        <View
          style={[
            styles.bottomBar,
            { paddingBottom: Math.max(insets.bottom, 16) },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Deploy agent"
            onPress={handleDeploy}
            disabled={isDeploying}
            style={({ pressed }) => [
              styles.deployButton,
              isDeploying && styles.deployButtonDisabled,
              pressed && styles.pressed,
            ]}
          >
            {isDeploying ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <AppText style={styles.deployButtonText}>Deploy Agent</AppText>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  backButton: {
    width: 47,
    height: 47,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backImage: {
    width: 47,
    height: 47,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 18,
    lineHeight: 23,
  },
  headerSettingsButton: {
    width: 47,
    height: 47,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  formContainer: {
    gap: 16,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  inputContainer: {
    backgroundColor: '#222222',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  multilineContainer: {
    minHeight: 90,
  },
  textInput: {
    color: '#FFFFFF',
    fontFamily: Fonts.regular,
    fontSize: 15,
    padding: 0,
  },
  multilineInput: {
    minHeight: 70,
    textAlignVertical: 'top',
  },
  collapsibleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  nestedInputs: {
    gap: 8,
  },
  addButton: {
    paddingVertical: 8,
  },
  addButtonText: {
    color: '#939393',
    fontFamily: Fonts.regular,
    fontSize: 14,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: '#1A1A1A',
  },
  deployButton: {
    height: 54,
    backgroundColor: '#FF4245',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deployButtonDisabled: {
    opacity: 0.6,
  },
  deployButtonText: {
    color: '#FFFFFF',
    fontFamily: Fonts.semibold,
    fontSize: 17,
  },
  pressed: {
    opacity: 0.8,
  },
});
