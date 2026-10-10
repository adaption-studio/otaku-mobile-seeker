// @ts-expect-error ungap structuredClone has no type declarations
import structuredClone from '@ungap/structured-clone';
import { TextDecoderStream, TextEncoderStream } from '@stardazed/streams-text-encoding';

// SAFETY: Polyfill global stream and structuredClone constructors if absent in runtime
if (!('structuredClone' in globalThis)) {
  Object.defineProperty(globalThis, 'structuredClone', {
    value: structuredClone,
    writable: true,
    configurable: true,
  });
}

if (!('TextEncoderStream' in globalThis)) {
  Object.defineProperty(globalThis, 'TextEncoderStream', {
    value: TextEncoderStream,
    writable: true,
    configurable: true,
  });
}

if (!('TextDecoderStream' in globalThis)) {
  Object.defineProperty(globalThis, 'TextDecoderStream', {
    value: TextDecoderStream,
    writable: true,
    configurable: true,
  });
}
