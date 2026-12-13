/**
 * User-facing copy for the non-custodial onboarding flow.
 */
export const OnboardingCopy = {
  // Start
  headline: "Agentic wallet for all your crypto interest",
  agreePrefix: "I agree to the ",
  terms: "Terms & Conditions",
  createWallet: "Create new wallet",
  existingWallet: "I already have a wallet",

  // Create
  create: {
    title: "Stay fully in charge\nof your wallets",
    features: [
      "Transfer wallet from & to any platform",
      "Backed by Android Hardware Keystore",
      "Your keys never leave this device",
    ],
    copy: "Copy to clipboard",
    copied: "Copied",
    continueButton: "I've written them down - Continue",
  },

  // Import
  importWallet: {
    title: "Import with\nseed phrases",
    features: [
      "Standard 12/24 word phrase",
      "Full custodial control",
      "Compatible with other wallets",
    ],
    placeholder: "Enter seed phrase or private key",
    paste: "Paste from clipboard",
    action: "Import Wallet",
  },

  // Referral
  referral: {
    title: "Enter referral code\nand get rewarded",
    placeholder: "Enter or paste your referral code",
    paste: "Paste from clipboard",
    action: "Continue",
    invalid: "Invalid referral code",
  },

  // Notifications
  notifications: {
    title: "Stay alerted and\nconnected with Otaku",
    label: "Turn on notifications",
    action: "Continue",
  },

  // Assistant permissions
  assistant: {
    title: "Let Otaku help you\nin the moment",
    cameraLabel: "Allow camera for the assistant",
    cameraSubtitle: "Snap a photo and attach it to Otaku AI",
    action: "Continue",
  },

  // Lock setup (onboarding) — copy from the old app's "biometrics" step.
  lock: {
    title:
      "Set up mobile\nlayered security so\nyour asset stays\nprivate to only you",
    biometricLabel: "Turn on Biometrics Auth",
    pinLabel: "Turn on Security PIN",
    action: "Continue",
  },

  // PIN setup (onboarding) — the old app's set/confirm step.
  pin: {
    setTitle: "Set PIN",
    confirmTitle: "Confirm PIN",
    setSubtitle: "Create a 4-digit security PIN",
    confirmSubtitle: "Re-enter your PIN to confirm",
    mismatch: "Wrong PIN",
    settingUp: "Setting up your wallet",
  },

  // Unlock overlay
  unlock: {
    welcomeBack: "Welcome Back",
    subtitle: "Enter your 4-Digit PIN",
    reason: "Unlock Otaku",
    forgotPin: "Forgot PIN?",
    wrongPin: "Wrong PIN. Try again.",
    error: "Authentication failed. Try again.",
  },

  // Reset confirmation
  reset: {
    title: "Reset Application?",
    body: "This permanently deletes your encrypted wallet from this device and returns Otaku to onboarding. Make sure you have backed up your recovery phrase.",
    cancel: "Cancel",
    confirm: "Reset App",
  },
} as const;
