import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo } from 'react';
import {
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Fonts } from '@/design/foundations/fonts';

const SEARCH_BUTTON_ICON = require('@/assets/discover/search_button.svg');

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
  const handleSearchPress = () => {
    Keyboard.dismiss();
    onSubmit?.();
  };

  return (
    <View style={styles.container}>
      {/* Search Input Pill (Figma node 442:1797) */}
      <View style={styles.inputContainer}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder="search anything"
          placeholderTextColor="rgba(255, 255, 255, 0.35)"
          style={styles.input}
          returnKeyType="search"
          onSubmitEditing={handleSearchPress}
          autoCorrect={false}
          autoCapitalize="none"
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

      {/* Red Search Button (Figma node 442:1804) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Search"
        onPress={handleSearchPress}
        style={({ pressed }) => [styles.searchButton, pressed && styles.pressed]}
      >
        <Image
          source={SEARCH_BUTTON_ICON}
          style={styles.searchButtonImage}
          contentFit="contain"
        />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 25,
  },
  inputContainer: {
    flex: 1,
    height: 47,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  input: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    fontFamily: Fonts.displayRegular,
    fontSize: 18,
    color: '#FFFFFF',
  },
  clearButton: {
    paddingLeft: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchButton: {
    width: 47,
    height: 47,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  searchButtonImage: {
    width: 47,
    height: 47,
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
});
