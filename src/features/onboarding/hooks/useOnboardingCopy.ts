import { useMemo } from 'react';

import { useTranslation } from '@/shared/hooks/useTranslation';

export function useOnboardingCopy() {
  const { t } = useTranslation();

  return useMemo(
    () => ({
      headline: t('onboardingUi.headline'),
      agreePrefix: t('onboardingUi.agreePrefix'),
      terms: t('onboardingUi.terms'),
      createWallet: t('onboardingUi.createWallet'),
      existingWallet: t('onboardingUi.existingWallet'),
      create: {
        title: t('onboardingUi.createTitle'),
        features: [
          t('onboardingUi.createFeature1'),
          t('onboardingUi.createFeature2'),
          t('onboardingUi.createFeature3'),
        ] as const,
        copy: t('onboardingUi.copy'),
        copied: t('onboardingUi.copied'),
        continueButton: t('onboardingUi.continueButton'),
      },
      importWallet: {
        title: t('onboardingUi.importTitle'),
        features: [
          t('onboardingUi.importFeature1'),
          t('onboardingUi.importFeature2'),
          t('onboardingUi.importFeature3'),
        ] as const,
        placeholder: t('onboardingUi.importPlaceholder'),
        paste: t('onboardingUi.paste'),
        action: t('onboardingUi.importAction'),
      },
      referral: {
        title: t('onboardingUi.referralTitle'),
        placeholder: t('onboardingUi.referralPlaceholder'),
        paste: t('onboardingUi.paste'),
        action: t('onboardingUi.continueAction'),
        invalid: t('onboardingUi.invalidReferral'),
      },
      notifications: {
        title: t('onboardingUi.notificationsTitle'),
        label: t('onboardingUi.notificationsLabel'),
        action: t('onboardingUi.continueAction'),
      },
      assistant: {
        title: t('onboardingUi.assistantTitle'),
        cameraLabel: t('onboardingUi.assistantCameraLabel'),
        cameraSubtitle: t('onboardingUi.assistantCameraSubtitle'),
        action: t('onboardingUi.continueAction'),
      },
      lock: {
        title: t('onboardingUi.lockTitle'),
        biometricLabel: t('onboardingUi.biometricLabel'),
        pinLabel: t('onboardingUi.pinLabel'),
        action: t('onboardingUi.continueAction'),
      },
      pin: {
        setTitle: t('onboardingUi.pinSetTitle'),
        confirmTitle: t('onboardingUi.pinConfirmTitle'),
        setSubtitle: t('onboardingUi.pinSetSubtitle'),
        confirmSubtitle: t('onboardingUi.pinConfirmSubtitle'),
        mismatch: t('onboardingUi.pinMismatch'),
        settingUp: t('onboardingUi.pinSettingUp'),
      },
      unlock: {
        welcomeBack: t('onboardingUi.unlockWelcomeBack'),
        subtitle: t('onboardingUi.unlockSubtitle'),
        reason: t('onboardingUi.unlockReason'),
        forgotPin: t('onboardingUi.unlockForgotPin'),
        wrongPin: t('onboardingUi.unlockWrongPin'),
        error: t('onboardingUi.unlockError'),
      },
      reset: {
        title: t('onboardingUi.resetTitle'),
        body: t('onboardingUi.resetBody'),
        cancel: t('onboardingUi.resetCancel'),
        confirm: t('onboardingUi.resetConfirm'),
      },
    }),
    [t],
  );
}
