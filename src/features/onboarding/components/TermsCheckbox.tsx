import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Radius } from '@/design/foundations/radius';
import { Spacing } from '@/design/foundations/spacing';
import { useOnboardingCopy } from '../hooks/useOnboardingCopy';

const CHECKBOX_SIZE = 20;

export type TermsCheckboxProps = {
  agreed: boolean;
  onToggle: () => void;
  onPressTerms: () => void;
};

export function TermsCheckbox({ agreed, onToggle, onPressTerms }: TermsCheckboxProps) {
  const copy = useOnboardingCopy();

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: agreed }}
      onPress={onToggle}
      style={styles.row}>
      <View style={[styles.box, agreed && styles.boxChecked]}>
        {agreed ? (
          <AppText variant="caption" style={styles.check}>
            ✓
          </AppText>
        ) : null}
      </View>
      <AppText variant="label" style={styles.label}>
        {copy.agreePrefix}
        <AppText variant="label" style={styles.link} onPress={onPressTerms}>
          {copy.terms}
        </AppText>
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  box: {
    width: CHECKBOX_SIZE,
    height: CHECKBOX_SIZE,
    borderWidth: 1,
    borderColor: palette.cream,
    borderRadius: Radius.xs,
    marginRight: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: {
    backgroundColor: palette.cream,
  },
  check: {
    color: palette.ink,
    fontSize: 12,
    lineHeight: 14,
  },
  label: {
    color: palette.cream,
  },
  link: {
    color: palette.brandRedAlt,
  },
});
