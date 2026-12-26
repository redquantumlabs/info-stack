/**
 * @format
 */

import React from 'react';
import { NativeModules } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

NativeModules.InfoStackSecurity = {
  encrypt: jest.fn(async (v: string) => `v1:mock:${v}`),
  decrypt: jest.fn(async (v: string) => v.replace('v1:mock:', '')),
  hashPin: jest.fn(async () => 'pbkdf2:1:aa:bb'),
  verifyPin: jest.fn(async () => true),
  encryptWithPassword: jest.fn(async () => '{}'),
  decryptWithPassword: jest.fn(async () => '{}'),
  randomBytesHex: jest.fn(async () => '0123456789abcdef'),
  setFlagSecure: jest.fn(async () => true),
};
NativeModules.InfoStackBiometric = {
  isAvailable: jest.fn(async () => ({ available: false, status: 'NO_HARDWARE' })),
  authenticate: jest.fn(async () => ({ success: false, cancelled: true })),
};
NativeModules.InfoStackSystem = {
  copyToClipboard: jest.fn(async () => true),
  clearClipboard: jest.fn(async () => true),
  saveDocument: jest.fn(async () => ({ saved: false, cancelled: true })),
  openDocument: jest.fn(async () => ({ opened: false, cancelled: true })),
  shareText: jest.fn(async () => true),
  setSystemBarAppearance: jest.fn(async () => true),
  getAppInfo: jest.fn(async () => ({
    appName: 'InfoStack',
    packageName: 'rql.infostack.com',
    versionName: '1.0.0',
    versionCode: 1,
    sdkInt: 35,
  })),
};

import { useInfoStackStore } from '../src/store/useInfoStackStore';
import { resetMemoryCache } from '../src/storage/localStore';

beforeEach(() => {
  resetMemoryCache();
});

test('store initializes cleanly offline with AsyncStorage', async () => {
  await useInfoStackStore.getState().initialize();
  const state = useInfoStackStore.getState();
  expect(state.initialized).toBe(true);
  expect(state.categories).toEqual([]);
  expect(state.stats.totalCategories).toBe(0);
  expect(React).toBeDefined();
  expect(ReactTestRenderer).toBeDefined();
});
