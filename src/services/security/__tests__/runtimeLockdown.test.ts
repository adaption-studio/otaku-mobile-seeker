'use strict';

import { describe, expect, it } from 'bun:test';

import { isRuntimeLockedDown, lockdownRuntimeIntrinsics } from '../runtimeLockdown';

describe('runtimeLockdown', () => {
  it('locks critical cryptographic globals, wipe methods, freezes Object.prototype, and preserves Babel/RN class inheritance', () => {
    expect(lockdownRuntimeIntrinsics()).toBe(true);
    expect(isRuntimeLockedDown()).toBe(true);
    expect(lockdownRuntimeIntrinsics()).toBe(true);

    const originalFill = Uint8Array.prototype.fill;
    const originalParse = JSON.parse;
    const originalStringify = JSON.stringify;
    const originalToString = Object.prototype.toString;

    // 1. TypedArray wipe methods cannot be replaced or reconfigured
    expect(() => {
      Uint8Array.prototype.fill = function noopFill() {
        return this;
      };
    }).toThrow(TypeError);

    expect(() => {
      Object.defineProperty(Uint8Array.prototype, 'fill', {
        value() {
          return this;
        },
      });
    }).toThrow(TypeError);
    expect(Uint8Array.prototype.fill).toBe(originalFill);

    // 2. JSON methods cannot be hijacked
    expect(() => {
      JSON.parse = () => null;
    }).toThrow(TypeError);
    expect(JSON.parse).toBe(originalParse);

    expect(() => {
      JSON.stringify = () => '';
    }).toThrow(TypeError);
    expect(JSON.stringify).toBe(originalStringify);

    // 3. Object.prototype pollution (`Object.prototype.__proto__ = ...`, `({}).__proto__.polluted = ...`,
    //    `Object.prototype.toString = ...`) is hard-blocked
    const protoDescriptor = Object.getOwnPropertyDescriptor(Object.prototype, '__proto__');
    expect(protoDescriptor?.configurable).toBe(false);
    expect(Object.isFrozen(Object.prototype)).toBe(true);

    expect(() => {
      protoDescriptor?.set?.call(Object.prototype, { polluted: true });
    }).toThrow('[RuntimeLockdown] Mutating Object.prototype.__proto__ is forbidden');

    expect(() => {
      protoDescriptor?.set?.call(Uint8Array.prototype, { polluted: true });
    }).toThrow('[RuntimeLockdown] Mutating Object.prototype.__proto__ is forbidden');

    expect(() => {
      Object.setPrototypeOf(Object.prototype, { polluted: true });
    }).toThrow(TypeError);

    expect(() => {
      // SAFETY: Intentionally attempting prototype pollution in strict mode to verify TypeError throw.
      const protoRecord = Object.prototype as Record<string, boolean>;
      protoRecord.pollutedFlag = true;
    }).toThrow(TypeError);

    expect(() => {
      Object.prototype.toString = () => 'hijacked';
    }).toThrow(TypeError);
    expect(Object.prototype.toString).toBe(originalToString);

    // 4. Legitimate Babel/React Native class inheritance (`subClass.__proto__ = superClass`,
    //    `{ __proto__: null }`) and SES overrideTaming (`Derived.prototype.toString = ...`) work cleanly!
    class BaseRnModule {
      greet(): string {
        return 'ok';
      }
    }

    class DerivedRnModule extends BaseRnModule {}

    protoDescriptor?.set?.call(DerivedRnModule, BaseRnModule);

    const instance = new DerivedRnModule();
    expect(instance.greet()).toBe('ok');

    const nullProtoDict: Record<string, string> = Object.assign(Object.create(null), { a: '1' });
    expect(Object.getPrototypeOf(nullProtoDict)).toBeNull();

    DerivedRnModule.prototype.toString = () => 'DerivedRnModule';
    expect(instance.toString()).toBe('DerivedRnModule');
    expect(({}).toString()).toBe('[object Object]');
  });
});
