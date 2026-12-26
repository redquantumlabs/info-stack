import { FieldType, SortOption } from '../types';

export interface FieldTypeMeta {
  type: FieldType;
  label: string;
  placeholder: string;
  icon: string;
  keyboardType: 'default' | 'email-address' | 'phone-pad' | 'url' | 'numeric';
  autoCapitalize: 'none' | 'sentences' | 'words';
  sensitiveByDefault: boolean;
}

export const FIELD_TYPES: FieldTypeMeta[] = [
  {
    type: 'text',
    label: 'Text',
    placeholder: 'Enter text value',
    icon: 'type',
    keyboardType: 'default',
    autoCapitalize: 'sentences',
    sensitiveByDefault: false,
  },
  {
    type: 'multiline',
    label: 'Multiline',
    placeholder: 'Write detailed notes...',
    icon: 'align-left',
    keyboardType: 'default',
    autoCapitalize: 'sentences',
    sensitiveByDefault: false,
  },
  {
    type: 'email',
    label: 'Email',
    placeholder: 'name@example.com',
    icon: 'mail',
    keyboardType: 'email-address',
    autoCapitalize: 'none',
    sensitiveByDefault: false,
  },
  {
    type: 'password',
    label: 'Password',
    placeholder: 'Enter secret or password',
    icon: 'lock',
    keyboardType: 'default',
    autoCapitalize: 'none',
    sensitiveByDefault: true,
  },
  {
    type: 'phone',
    label: 'Phone',
    placeholder: '+91 98765 43210',
    icon: 'phone',
    keyboardType: 'phone-pad',
    autoCapitalize: 'none',
    sensitiveByDefault: false,
  },
  {
    type: 'url',
    label: 'URL',
    placeholder: 'https://example.com',
    icon: 'link',
    keyboardType: 'url',
    autoCapitalize: 'none',
    sensitiveByDefault: false,
  },
  {
    type: 'number',
    label: 'Number',
    placeholder: '0123456789',
    icon: 'hash',
    keyboardType: 'numeric',
    autoCapitalize: 'none',
    sensitiveByDefault: false,
  },
  {
    type: 'date',
    label: 'Date',
    placeholder: 'YYYY-MM-DD',
    icon: 'calendar',
    keyboardType: 'default',
    autoCapitalize: 'none',
    sensitiveByDefault: false,
  },
];

export function getFieldTypeMeta(type: FieldType): FieldTypeMeta {
  return FIELD_TYPES.find(item => item.type === type) ?? FIELD_TYPES[0];
}

export const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: 'custom', label: 'Custom Order' },
  { value: 'name_asc', label: 'Alphabetical (A–Z)' },
  { value: 'name_desc', label: 'Alphabetical (Z–A)' },
  { value: 'created_desc', label: 'Recently Created' },
  { value: 'updated_desc', label: 'Recently Updated' },
];

export function maskSecret(value: string): string {
  if (!value) {
    return '••••••••';
  }
  const len = Math.max(6, Math.min(14, value.length));
  return '•'.repeat(len);
}

export function formatDate(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export function formatDateTime(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 17) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function getBackupFilename(encrypted: boolean): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  return `infostack-backup-${stamp}${encrypted ? '.enc' : ''}.json`;
}

export function getAutoLockLabel(seconds: number): string {
  if (seconds === 0) {
    return 'Immediately';
  }
  if (seconds < 60) {
    return `${seconds} sec`;
  }
  return `${Math.round(seconds / 60)} min`;
}

export function getClipboardLabel(seconds: number): string {
  if (seconds === 0) {
    return 'Never';
  }
  if (seconds < 60) {
    return `${seconds} sec`;
  }
  return `${Math.round(seconds / 60)} min`;
}
