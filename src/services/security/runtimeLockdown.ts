type ObjectPrototypeIntrinsic = typeof Object.prototype;

type LockableTarget =
  | Crypto
  | Uint8Array
  | ArrayBuffer
  | TextEncoder
  | TextDecoder
  | JSON
  | ObjectConstructor
  | ObjectPrototypeIntrinsic;

let intrinsicsLocked = false;

const savedDefineProperty = Object.defineProperty;

const savedGetOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;

const savedGetOwnPropertyNames = Object.getOwnPropertyNames;

const savedHasOwn = Object.prototype.hasOwnProperty;

const savedIsExtensible = Object.isExtensible;

const savedFreeze = Object.freeze;

function lockStaticDataOrAccessor(target: LockableTarget, propertyKey: string): void {
  const descriptor = savedGetOwnPropertyDescriptor(target, propertyKey);

  if (!descriptor || !descriptor.configurable) {
    return;
  }

  try {
    if ('value' in descriptor) {
      savedDefineProperty(target, propertyKey, {
        value: descriptor.value,
        enumerable: descriptor.enumerable,
        writable: false,
        configurable: false,
      });

      return;
    }

    savedDefineProperty(target, propertyKey, {
      get: descriptor.get,
      set: descriptor.set,
      enumerable: descriptor.enumerable,
      configurable: false,
    });
  } catch (err: unknown) {
    console.warn(
      `[RuntimeLockdown] Unable to lock ${propertyKey}:`,
      err instanceof Error ? err.message : String(err)
    );
  }
}

/**
 * Implements Endo SES / `@lavamoat/react-native-lockdown` (`enablePropertyOverrides`,
 * `overrideTaming: 'severe'`): converts configurable data properties on shared prototypes into
 * override-safe accessors before freezing the prototype.
 *
 * - Direct assignment on the intrinsic prototype itself (`Object.prototype.toString = ...`,
 *   `Uint8Array.prototype.fill = ...`) throws `TypeError`.
 * - Assignment on an extensible derived object or subclass prototype (`MyClass.prototype.toString = ...`,
 *   `Buffer.prototype.slice = ...`) defines an own data property on the derived receiver instead of
 *   triggering the ECMAScript "Override Mistake".
 */
function enablePrototypePropertyOverrides(
  protoTarget: LockableTarget,
  targetLabel: string
): void {
  const propNames = savedGetOwnPropertyNames(protoTarget);

  for (const prop of propNames) {
    if (prop === '__proto__') {
      continue;
    }

    const desc = savedGetOwnPropertyDescriptor(protoTarget, prop);

    if (!desc || !desc.configurable || !('value' in desc)) {
      continue;
    }

    const originalValue: unknown = desc.value;

    try {
      const getter = function getIntrinsicValue() {
        return originalValue;
      };

      const setter = function setOverrideValue(this: LockableTarget, nextValue: never) {
        if (
          this === null ||
          this === undefined ||
          Object(this) === protoTarget ||
          !savedIsExtensible(Object(this))
        ) {
          throw new TypeError(
            `[RuntimeLockdown] Cannot assign to read-only intrinsic property '${prop}' of '${targetLabel}'`
          );
        }

        // SAFETY: `Object(this)` boxes primitives and preserves extensible object references.
        const receiver = Object(this) as LockableTarget;

        if (savedHasOwn.call(receiver, prop)) {
          const ownDesc = savedGetOwnPropertyDescriptor(receiver, prop);

          if (ownDesc && 'value' in ownDesc && ownDesc.writable) {
            savedDefineProperty(receiver, prop, {
              value: nextValue,
              writable: true,
              enumerable: ownDesc.enumerable,
              configurable: ownDesc.configurable,
            });

            return;
          }
        }

        savedDefineProperty(receiver, prop, {
          value: nextValue,
          writable: true,
          enumerable: true,
          configurable: true,
        });
      };

      savedDefineProperty(protoTarget, prop, {
        get: getter,
        set: setter,
        enumerable: desc.enumerable,
        configurable: false,
      });
    } catch (err: unknown) {
      console.warn(
        `[RuntimeLockdown] Unable to install override accessor for ${targetLabel}.${prop}:`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }
}

function freezeTarget(target: LockableTarget, label: string): void {
  try {
    savedFreeze(target);
  } catch (err: unknown) {
    console.warn(
      `[RuntimeLockdown] Unable to freeze ${label}:`,
      err instanceof Error ? err.message : String(err)
    );
  }
}

/**
 * Guards `Object.prototype.__proto__` identically to Endo SES (`%ObjectPrototype%['--proto--']`):
 * - Blocks mutating `Object.prototype` itself or any frozen/non-extensible intrinsic prototype
 *   (`Object.prototype.__proto__ = ...`, `Uint8Array.prototype.__proto__ = ...`).
 * - Preserves standard ECMAScript prototype linking on extensible objects (`subClass.__proto__ = superClass`,
 *   `{ __proto__: null }`) required by Babel class inheritance and React Native core modules
 *   (`I18nManager`, `NativeAppearance`, `LogBoxInspectorContainer`).
 */
function guardObjectPrototypeAccessor(lockedPrototypes: ReadonlySet<LockableTarget>): void {
  const protoDescriptor = savedGetOwnPropertyDescriptor(Object.prototype, '__proto__');

  if (!protoDescriptor || !protoDescriptor.configurable) {
    return;
  }

  const originalGetter = protoDescriptor.get;
  const originalSetter = protoDescriptor.set;

  if (!originalSetter) {
    return;
  }

  try {
    const guardedProtoSetter = function setGuardedProto(
      this: LockableTarget,
      nextProto: LockableTarget | null
    ) {
      if (this === null || this === undefined) {
        throw new TypeError('[RuntimeLockdown] Cannot set __proto__ on null or undefined');
      }

      // SAFETY: `Object(this)` boxes primitives into their wrapper object and preserves object identity.
      const receiver = Object(this) as LockableTarget;

      if (
        receiver === Object.prototype ||
        lockedPrototypes.has(receiver) ||
        !savedIsExtensible(receiver)
      ) {
        throw new TypeError('[RuntimeLockdown] Mutating Object.prototype.__proto__ is forbidden');
      }

      originalSetter.call(this, nextProto);
    };

    savedDefineProperty(Object.prototype, '__proto__', {
      get: originalGetter,
      set: guardedProtoSetter,
      enumerable: protoDescriptor.enumerable,
      configurable: false,
    });
  } catch (err: unknown) {
    console.warn(
      '[RuntimeLockdown] Unable to guard Object.prototype.__proto__:',
      err instanceof Error ? err.message : String(err)
    );
  }
}

/**
 * Supply-chain hardening aligned with `@lavamoat/react-native-lockdown` (Endo SES):
 * - Freezes `globalThis.crypto`, `JSON`, `Object.prototype`, `%TypedArray%.prototype`,
 *   `Uint8Array.prototype`, `ArrayBuffer.prototype`, `TextEncoder.prototype`, and `TextDecoder.prototype`.
 * - Installs SES `enablePropertyOverrides` accessors prior to freezing so derived constructors
 *   and React Native modules never hit the ECMAScript Override Mistake, while direct mutation or
 *   prototype pollution (`({}).__proto__.polluted = 1`, `Object.prototype.__proto__ = ...`,
 *   `Uint8Array.prototype.fill = ...`) throws `TypeError`.
 */
export function lockdownRuntimeIntrinsics(): boolean {
  if (intrinsicsLocked) {
    return true;
  }

  if (globalThis.crypto) {
    lockStaticDataOrAccessor(globalThis.crypto, 'getRandomValues');
    lockStaticDataOrAccessor(globalThis.crypto, 'randomUUID');
    lockStaticDataOrAccessor(globalThis.crypto, 'subtle');
    freezeTarget(globalThis.crypto, 'globalThis.crypto');
  }

  // SAFETY: `Object.getPrototypeOf(Uint8Array.prototype)` is `%TypedArray%.prototype`,
  // which owns `fill`, `slice`, `subarray`, and `set` inherited by `Uint8Array`.
  const typedArrayPrototype = Object.getPrototypeOf(Uint8Array.prototype) as Uint8Array | null;

  const protectedPrototypes = new Set<LockableTarget>([
    Object.prototype,
    Uint8Array.prototype,
    ArrayBuffer.prototype,
    TextEncoder.prototype,
    TextDecoder.prototype,
  ]);

  if (typedArrayPrototype) {
    protectedPrototypes.add(typedArrayPrototype);
    enablePrototypePropertyOverrides(typedArrayPrototype, '%TypedArray%.prototype');
    freezeTarget(typedArrayPrototype, '%TypedArray%.prototype');
  }

  enablePrototypePropertyOverrides(Uint8Array.prototype, 'Uint8Array.prototype');
  freezeTarget(Uint8Array.prototype, 'Uint8Array.prototype');

  enablePrototypePropertyOverrides(ArrayBuffer.prototype, 'ArrayBuffer.prototype');
  freezeTarget(ArrayBuffer.prototype, 'ArrayBuffer.prototype');

  enablePrototypePropertyOverrides(TextEncoder.prototype, 'TextEncoder.prototype');
  freezeTarget(TextEncoder.prototype, 'TextEncoder.prototype');

  enablePrototypePropertyOverrides(TextDecoder.prototype, 'TextDecoder.prototype');
  freezeTarget(TextDecoder.prototype, 'TextDecoder.prototype');

  lockStaticDataOrAccessor(JSON, 'parse');
  lockStaticDataOrAccessor(JSON, 'stringify');
  freezeTarget(JSON, 'JSON');

  lockStaticDataOrAccessor(Object, 'freeze');
  lockStaticDataOrAccessor(Object, 'defineProperty');
  lockStaticDataOrAccessor(Object, 'getOwnPropertyDescriptor');
  lockStaticDataOrAccessor(Object, 'setPrototypeOf');

  guardObjectPrototypeAccessor(protectedPrototypes);
  enablePrototypePropertyOverrides(Object.prototype, 'Object.prototype');
  freezeTarget(Object.prototype, 'Object.prototype');

  intrinsicsLocked = true;

  return true;
}

export function isRuntimeLockedDown(): boolean {
  return intrinsicsLocked;
}
