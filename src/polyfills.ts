// @ts-expect-error ungap structuredClone has no type declarations
import structuredClone from '@ungap/structured-clone';
import { TextDecoderStream, TextEncoderStream } from '@stardazed/streams-text-encoding';

import { lockdownRuntimeIntrinsics } from '@/services/security/runtimeLockdown';

// SAFETY: Polyfill global stream and structuredClone constructors if absent in runtime
if (!('structuredClone' in globalThis)) {
  Object.defineProperty(globalThis, 'structuredClone', {
    value: structuredClone,
    writable: false,
    configurable: false,
  });
}

if (!('TextEncoderStream' in globalThis)) {
  Object.defineProperty(globalThis, 'TextEncoderStream', {
    value: TextEncoderStream,
    writable: false,
    configurable: false,
  });
}

if (!('TextDecoderStream' in globalThis)) {
  Object.defineProperty(globalThis, 'TextDecoderStream', {
    value: TextDecoderStream,
    writable: false,
    configurable: false,
  });
}

lockdownRuntimeIntrinsics();
