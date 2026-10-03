/**
 * User-facing copy for the onboarding flow.
 *
 * Note: on Seeker the app never sees a seed phrase/private key — creation and
 * import happen inside Seed Vault — so this copy reflects delegated custody.
 */
export const OnboardingCopy = {
  // Start
  headline: 'Agentic wallet for all your crypto interest',
  agreePrefix: 'I agree to the ',
  terms: 'Terms & Conditions',
  createWallet: 'Create new wallet',
  existingWallet: 'I already have a wallet',

  // Create
  create: {
    title: 'Create your wallet',
    subtitle:
      'Your keys are generated and stored inside Seed Vault — the app never sees them.',
    action: 'Create with Seed Vault',
    errorTitle: 'Creation failed',
    errorMessage: 'Seed Vault could not create the wallet.',
  },

  // Import
  importWallet: {
    title: 'Use an existing wallet',
    subtitle:
      'Import a recovery phrase inside Seed Vault. Your phrase is never shared with the app.',
    action: 'Import with Seed Vault',
    errorTitle: 'Import failed',
    errorMessage: 'Seed Vault could not import the wallet.',
  },

  // Referral
  referral: {
    title: 'Enter a referral code',
    subtitle: 'Optional — add a code to get rewarded.',
    placeholder: 'Enter or paste your referral code',
    action: 'Continue',
    invalid: 'Invalid referral code.',
  },

  // Notifications
  notifications: {
    title: 'Turn on notifications to stay alert all day',
    label: 'Turn on notifications',
    action: 'Continue',
  },

  // Lock (device authentication)
  lock: {
    title: 'Secure your wallet',
    subtitle: 'Choose how Otaku asks you to unlock it on this device.',
    biometricLabel: 'Biometric + device passcode',
    passcodeLabel: 'Device passcode only',
    action: 'Continue',
    unavailable: 'Device authentication is not set up on this device.',
  },

  // Unlock overlay
  unlock: {
    title: 'Unlock Otaku',
    subtitle: 'Authenticate to continue.',
    action: 'Unlock',
    error: 'Authentication failed. Try again.',
  },
} as const;
