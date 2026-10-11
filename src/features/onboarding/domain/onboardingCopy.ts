/**
 * User-facing copy for the onboarding flow (ported from the old app's English
 * strings). Seed custody delegates to Seed Vault, so seed-phrase copy is shown as
 * a visual shell only.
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
    seedlessTitle: 'Never worry about\nlosing your assets',
    seedlessFeatures: [
      'No need to memorize seed phrases',
      'Authenticate with Google',
      'Your data is yours alone',
    ],
    seedlessToggle: 'Seedless',
    continueWithGoogle: 'Continue with Google',
    seedTitle: 'Stay fully in charge\nof your wallets',
    seedFeatures: [
      'Transfer wallet from & to any platform',
      'Manage your security yourself',
      'Keep your seed phrase safe',
    ],
    seedToggle: 'Use seed phrase',
    copy: 'Copy to clipboard',
    copied: 'Copied',
    continueButton: "I've written them down - Continue",
    action: 'Create Wallet',
  },

  // Import
  importWallet: {
    seedlessTitle: 'Import without\ntouching seed phrases',
    seedTitle: 'Import with\nseed phrases',
    seedlessFeatures: [
      'Recover easily with Google',
      'No text backups needed',
      'Secure cloud backup',
    ],
    seedFeatures: [
      'Standard 12/24 word phrase',
      'Full custodial control',
      'Compatible with other wallets',
    ],
    seedlessToggle: 'Seedless Import',
    seedToggle: 'Use Seed/Key',
    googleAction: 'Import with Google (Coming Soon)',
    placeholder: 'Enter seed phrase or private key',
    paste: 'Paste from clipboard',
    action: 'Import Wallet',
  },

  // Referral
  referral: {
    title: 'Enter referral code\nand get rewarded',
    placeholder: 'Enter or paste your referral code',
    paste: 'Paste from clipboard',
    action: 'Continue',
    invalid: 'Invalid referral code',
  },

  // Notifications & Voice Assistant
  notifications: {
    title: 'Stay alerted and\nconnected with Otaku',
    label: 'Turn on notifications',
    voiceLabel: 'Turn on voice activation',
    voiceSubtitle: 'Say "Need Help Now" to wake Otaku',
    action: 'Continue',
  },

  // Lock setup (onboarding) — copy from the old app's "biometrics" step.
  lock: {
    title: 'Set up mobile\nlayered security so\nyour asset stays\nprivate to only you',
    biometricLabel: 'Turn on Biometrics Auth',
    pinLabel: 'Turn on Security PIN',
    action: 'Continue',
  },

  // PIN setup (onboarding) — the old app's set/confirm step.
  pin: {
    setTitle: 'Set PIN',
    confirmTitle: 'Confirm PIN',
    setSubtitle: 'Create a 4-digit security PIN',
    confirmSubtitle: 'Re-enter your PIN to confirm',
    mismatch: 'Wrong PIN',
    settingUp: 'Setting up your wallet',
  },

  // Unlock overlay
  unlock: {
    welcomeBack: 'Welcome Back',
    subtitle: 'Enter your 4-Digit PIN',
    reason: 'Unlock Otaku',
    forgotPin: 'Forgot PIN?',
    wrongPin: 'Wrong PIN. Try again.',
    error: 'Authentication failed. Try again.',
  },

  // Reset confirmation
  reset: {
    title: 'Reset Application?',
    body: 'This returns Otaku to onboarding and clears local preferences. Your Seed Vault wallets are not affected.',
    cancel: 'Cancel',
    confirm: 'Reset App',
  },
} as const;
