import { NativeModules } from 'react-native';

export type SqlParam = string | number | boolean | null;

export interface ExecuteResult {
  insertId: number;
  rowsAffected: number;
}

export interface TransactionStatement {
  sql: string;
  params?: SqlParam[];
}

export interface InfoStackDatabaseNative {
  execute(sql: string, params?: SqlParam[] | null): Promise<ExecuteResult>;
  query<T = Record<string, unknown>>(
    sql: string,
    params?: SqlParam[] | null,
  ): Promise<T[]>;
  runTransaction(statements: TransactionStatement[]): Promise<boolean>;
}

export interface InfoStackSecurityNative {
  encrypt(plaintext: string): Promise<string>;
  decrypt(payload: string): Promise<string>;
  hashPin(pin: string): Promise<string>;
  verifyPin(pin: string, storedHash: string): Promise<boolean>;
  encryptWithPassword(plaintext: string, password: string): Promise<string>;
  decryptWithPassword(envelopeJson: string, password: string): Promise<string>;
  randomBytesHex(byteLength: number): Promise<string>;
  setFlagSecure(enabled: boolean): Promise<boolean>;
}

export interface BiometricAvailability {
  available: boolean;
  status: string;
}

export interface BiometricAuthResult {
  success: boolean;
  cancelled: boolean;
  error?: string;
}

export interface InfoStackBiometricNative {
  isAvailable(): Promise<BiometricAvailability>;
  authenticate(
    title: string,
    subtitle: string,
    cancelText: string,
  ): Promise<BiometricAuthResult>;
}

export interface SaveDocumentResult {
  saved: boolean;
  cancelled: boolean;
  name?: string;
  uri?: string;
}

export interface OpenDocumentResult {
  opened: boolean;
  cancelled: boolean;
  name?: string;
  content?: string;
}

export interface AppInfo {
  appName: string;
  packageName: string;
  versionName: string;
  versionCode: number;
  sdkInt: number;
}

export interface InfoStackSystemNative {
  copyToClipboard(
    text: string,
    sensitive: boolean,
    clearAfterSeconds: number,
  ): Promise<boolean>;
  clearClipboard(): Promise<boolean>;
  saveDocument(
    suggestedFileName: string,
    content: string,
    mimeType: string,
  ): Promise<SaveDocumentResult>;
  openDocument(): Promise<OpenDocumentResult>;
  shareText(title: string, text: string): Promise<boolean>;
  getAppInfo(): Promise<AppInfo>;
}

export const InfoStackDatabase =
  NativeModules.InfoStackDatabase as InfoStackDatabaseNative;

export const InfoStackSecurity =
  NativeModules.InfoStackSecurity as InfoStackSecurityNative;

export const InfoStackBiometric =
  NativeModules.InfoStackBiometric as InfoStackBiometricNative;

export const InfoStackSystem =
  NativeModules.InfoStackSystem as InfoStackSystemNative;
