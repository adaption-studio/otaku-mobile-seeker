import type { Platform } from 'react-native';
import { z } from 'zod';

const platformConstantsSchema = z.object({
  Model: z.string().optional(),
  Brand: z.string().optional(),
  Manufacturer: z.string().optional(),
});

const reactNativePlatformSchema = z.object({
  Platform: z.object({
    OS: z.string(),
    constants: platformConstantsSchema.optional(),
  }),
});

/**
 * Pure predicate matching Solana Mobile's lightweight Platform.constants check.
 * Decodes `Platform.constants` at the boundary with Zod.
 */
export function isSeekerPlatformConstants(
  constants: Platform['constants'] | z.infer<typeof platformConstantsSchema> | undefined,
  os = 'android',
): boolean {
  if (os !== 'android') {
    return false;
  }

  const parsed = platformConstantsSchema.safeParse(constants);

  if (!parsed.success) {
    return false;
  }

  return parsed.data.Model?.trim().toLowerCase() === 'seeker';
}

function loadReactNativePlatform(): z.infer<typeof reactNativePlatformSchema>['Platform'] | undefined {
  try {
    // Lazy require avoids importing `react-native` Flow syntax when running pure-Bun unit tests.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const parsed = reactNativePlatformSchema.safeParse(require('react-native'));

    return parsed.success ? parsed.data.Platform : undefined;
  } catch {
    return undefined;
  }
}

/** True when running on Android inside the Solana Mobile runtime. */
export function isAndroidRuntime(): boolean {
  const platform = loadReactNativePlatform();

  return platform?.OS === 'android';
}

/**
 * True when the current device reports `Model === "Seeker"` on Android.
 * Note: Platform.constants is lightweight UI detection and is not hardware-attested.
 */
export function isSeekerDevice(): boolean {
  const platform = loadReactNativePlatform();

  if (platform === undefined) {
    return false;
  }

  return isSeekerPlatformConstants(platform.constants, platform.OS);
}
