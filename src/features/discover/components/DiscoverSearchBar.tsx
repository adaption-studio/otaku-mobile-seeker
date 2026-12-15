import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import {
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';

type DiscoverSearchBarProps = {
  value: string;
  onChangeText: (text: string) => void;
  onClear?: () => void;
  onSubmit?: () => void;
};

export const DiscoverSearchBar = memo(function DiscoverSearchBar({
  value,
  onChangeText,
  onClear,
  onSubmit,
}: DiscoverSearchBarProps) {
  const { t } = useTranslation();

  const handleSearchPress = () => {
    Keyboard.dismiss();
    onSubmit?.();
  };

  return (
    <View style={styles.container}>
      <View style={styles.inputContainer}>
        <Ionicons
          name="search-outline"
          size={20}
          color="rgba(255, 255, 255, 0.55)"
          style={styles.searchIcon}
        />

        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={t('discoverUi.searchPlaceholder')}
          placeholderTextColor="rgba(255, 255, 255, 0.45)"
          style={styles.input}
          returnKeyType="search"
          onSubmitEditing={handleSearchPress}
          autoCorrect={false}
          autoCapitalize="none"
          selectionColor="#FF383C"
        />

        {value.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={onClear}
            hitSlop={8}
            style={styles.clearButton}
          >
            <Ionicons name="close-circle" size={18} color="rgba(255, 255, 255, 0.45)" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
  },
  inputContainer: {
    height: 48,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  searchIcon: {
    flexShrink: 0,
  },
  input: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    color: '#FFFFFF',
  },
  clearButton: {
    paddingLeft: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
