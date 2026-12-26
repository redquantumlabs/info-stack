import { FieldType } from '../types';

export interface SampleField {
  label: string;
  value: string;
  fieldType: FieldType;
}

export interface SampleItem {
  name: string;
  description: string;
  icon: string;
  isFavorite?: boolean;
  fields: SampleField[];
}

export interface SampleCategory {
  name: string;
  description: string;
  icon: string;
  color: string;
  isFavorite?: boolean;
  items: SampleItem[];
}

/**
 * Clearly fictional sample data users can optionally load on first launch.
 * Never contains real credentials.
 */
export const SAMPLE_CATEGORIES: SampleCategory[] = [
  {
    name: 'Social Media',
    description: 'Accounts, handles, and recovery details',
    icon: 'share-2',
    color: '#5267E8',
    isFavorite: true,
    items: [
      {
        name: 'Google',
        description: 'Sample personal Google account',
        icon: 'mail',
        isFavorite: true,
        fields: [
          { label: 'Email', value: 'demo.user@example.com', fieldType: 'email' },
          { label: 'Username', value: 'demo_user', fieldType: 'text' },
          { label: 'Password', value: 'Demo-Pass-Not-Real!', fieldType: 'password' },
          { label: 'Website', value: 'https://accounts.google.com', fieldType: 'url' },
          { label: 'Recovery Email', value: 'recovery@example.com', fieldType: 'email' },
          { label: 'Notes', value: 'Fictional sample entry. Edit or delete anytime.', fieldType: 'multiline' },
        ],
      },
      {
        name: 'Instagram',
        description: 'Sample creator profile',
        icon: 'camera',
        fields: [
          { label: 'Email', value: 'demo.user@example.com', fieldType: 'email' },
          { label: 'Username', value: '@example_creator', fieldType: 'text' },
          { label: 'Password', value: 'Insta-Sample-123', fieldType: 'password' },
          { label: 'Profile Link', value: 'https://instagram.com/example', fieldType: 'url' },
        ],
      },
      {
        name: 'WhatsApp',
        description: 'Messaging & backup reference',
        icon: 'message-circle',
        fields: [
          { label: 'Phone Number', value: '+91 90000 00000', fieldType: 'phone' },
          { label: 'Backup Email', value: 'backup@example.com', fieldType: 'email' },
          { label: 'Notes', value: 'Chat backup runs weekly (sample note).', fieldType: 'multiline' },
        ],
      },
    ],
  },
  {
    name: 'Banking',
    description: 'Fictional account & branch details',
    icon: 'landmark',
    color: '#0D9488',
    items: [
      {
        name: 'HDFC Bank',
        description: 'Sample savings account',
        icon: 'credit-card',
        isFavorite: true,
        fields: [
          { label: 'Account Holder', value: 'Alex Example', fieldType: 'text' },
          { label: 'Account Number', value: '00001234567890', fieldType: 'number' },
          { label: 'IFSC', value: 'HDFC0000000', fieldType: 'text' },
          { label: 'Branch', value: 'Sample Central Branch', fieldType: 'text' },
          { label: 'Customer Care', value: '1800 000 0000', fieldType: 'phone' },
        ],
      },
      {
        name: 'SBI',
        description: 'Sample secondary account',
        icon: 'wallet',
        fields: [
          { label: 'Account Holder', value: 'Alex Example', fieldType: 'text' },
          { label: 'Account Number', value: '00009876543210', fieldType: 'number' },
          { label: 'IFSC', value: 'SBIN0000000', fieldType: 'text' },
          { label: 'Branch', value: 'Example Park Branch', fieldType: 'text' },
        ],
      },
    ],
  },
  {
    name: 'Personal',
    description: 'Everyday records & quick notes',
    icon: 'user',
    color: '#F97316',
    items: [
      {
        name: 'Home Wi-Fi',
        description: 'Router & guest network info',
        icon: 'wifi',
        fields: [
          { label: 'Network Name', value: 'Example_Home_5G', fieldType: 'text' },
          { label: 'Wi-Fi Password', value: 'SampleWifiPass99', fieldType: 'password' },
          { label: 'Router Portal', value: 'http://192.168.1.1', fieldType: 'url' },
        ],
      },
    ],
  },
  {
    name: 'Work',
    description: 'Tools, portals, and project links',
    icon: 'briefcase',
    color: '#7B61FF',
    items: [
      {
        name: 'Workspace Portal',
        description: 'Sample team dashboard',
        icon: 'laptop',
        fields: [
          { label: 'Portal URL', value: 'https://workspace.example.com', fieldType: 'url' },
          { label: 'Work Email', value: 'alex@company.example', fieldType: 'email' },
          { label: 'Renewal Date', value: '2027-01-15', fieldType: 'date' },
        ],
      },
    ],
  },
];
