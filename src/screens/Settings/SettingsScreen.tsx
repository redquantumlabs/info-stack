import React, { useEffect, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ChevronRight,
  Clipboard,
  Database,
  EyeOff,
  Fingerprint,
  Info,
  KeyRound,
  Lock,
  Monitor,
  Moon,
  Share2,
  Shield,
  Star,
  Sun,
  Timer,
  Trash2,
} from 'lucide-react-native';
import { RootStackParamList, ThemeMode } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';
import { InfoStackSystem } from '../../native/modules';
import { checkBiometricAvailability } from '../../services/biometric/biometricService';
import { getAutoLockLabel, getClipboardLabel } from '../../utils/format';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { ConfirmDialog } from '../../components/dialogs/ConfirmDialog';
import {
  ActionSheetModal,
  SheetAction,
} from '../../components/dialogs/ActionSheetModal';
import { InfoModal } from '../../components/dialogs/InfoModal';

type StackNav = NativeStackNavigationProp<RootStackParamList>;

const THEME_OPTIONS: Array<{
  mode: ThemeMode;
  label: string;
  icon: typeof Sun;
}> = [
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'dark', label: 'Dark', icon: Moon },
  { mode: 'system', label: 'System', icon: Monitor },
];

export function SettingsScreen() {
  const { theme, themeMode, setThemeMode } = useTheme();
  const navigation = useNavigation<StackNav>();

  const settings = useInfoStackStore(state => state.settings);
  const updateSetting = useInfoStackStore(state => state.updateSetting);
  const clearAllData = useInfoStackStore(state => state.clearAllData);
  const showToast = useInfoStackStore(state => state.showToast);

  const [versionLabel, setVersionLabel] = useState('1.0.0');
  const [packageName, setPackageName] = useState('rql.infostack.com');
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [autoLockSheetOpen, setAutoLockSheetOpen] = useState(false);
  const [clipboardSheetOpen, setClipboardSheetOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<{
    title: string;
    body: string;
  } | null>(null);

  useEffect(() => {
    InfoStackSystem.getAppInfo()
      .then(info => {
        setVersionLabel(`${info.versionName} (${info.versionCode})`);
        setPackageName(info.packageName);
      })
      .catch(() => {});
    checkBiometricAvailability()
      .then(res => setBiometricAvailable(res.available))
      .catch(() => setBiometricAvailable(false));
  }, []);

  const handleToggleAppLock = (next: boolean) => {
    if (next) {
      navigation.navigate('PinSetup', { mode: 'enable' });
    } else {
      navigation.navigate('PinSetup', { mode: 'disable' });
    }
  };

  const handleToggleBiometric = async (next: boolean) => {
    if (next && !biometricAvailable) {
      showToast(
        'No biometric hardware or enrolled fingerprint/face found.',
        'error',
      );
      return;
    }
    if (next && (!settings.appLockEnabled || !settings.pinHash)) {
      showToast('Enable PIN App Lock first.', 'info');
      navigation.navigate('PinSetup', { mode: 'enable' });
      return;
    }
    await updateSetting('biometricEnabled', next);
    showToast(
      next ? 'Biometric unlock enabled' : 'Biometric unlock disabled',
      'success',
    );
  };

  const autoLockActions: SheetAction[] = [0, 30, 60, 300].map(sec => ({
    label: getAutoLockLabel(sec),
    onPress: () => {
      updateSetting('autoLockSeconds', sec)
        .then(() => showToast(`Auto-lock set to ${getAutoLockLabel(sec)}`, 'info'))
        .catch(() => {});
    },
  }));

  const clipboardActions: SheetAction[] = [0, 15, 30, 60, 120].map(sec => ({
    label: getClipboardLabel(sec),
    onPress: () => {
      updateSetting('clipboardClearSeconds', sec)
        .then(() =>
          showToast(
            sec === 0
              ? 'Clipboard auto-clear disabled'
              : `Sensitive copies clear after ${getClipboardLabel(sec)}`,
            'info',
          ),
        )
        .catch(() => {});
    },
  }));

  const handleShareApp = async () => {
    try {
      await InfoStackSystem.shareText(
        'Info Stack',
        'Check out Info Stack — a clean, offline-first personal information organizer for Android!',
      );
    } catch {
      showToast('Could not open share menu', 'error');
    }
  };

  const handleRateApp = async () => {
    try {
      await Linking.openURL(`market://details?id=${packageName}`);
    } catch {
      showToast('Play Store unavailable until published.', 'info');
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.text }]}>
          Settings
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
          Appearance
        </Text>
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.themeRow}>
            {THEME_OPTIONS.map(opt => {
              const Icon = opt.icon;
              const active = themeMode === opt.mode;
              return (
                <Pressable
                  key={opt.mode}
                  onPress={() => setThemeMode(opt.mode)}
                  style={[
                    styles.themeChip,
                    {
                      backgroundColor: active
                        ? theme.colors.primary
                        : theme.colors.surfaceAlt,
                    },
                  ]}
                >
                  <Icon
                    size={16}
                    color={active ? '#FFFFFF' : theme.colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.themeText,
                      { color: active ? '#FFFFFF' : theme.colors.text },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
          Security & Privacy
        </Text>
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <SettingRow
            icon={<Lock size={19} color={theme.colors.primary} />}
            title="PIN App Lock"
            subtitle={settings.appLockEnabled ? 'Enabled' : 'Disabled'}
            right={
              <Switch
                value={settings.appLockEnabled}
                onValueChange={handleToggleAppLock}
                trackColor={{
                  false: theme.colors.borderStrong,
                  true: theme.colors.primary,
                }}
                thumbColor="#FFFFFF"
              />
            }
          />
          {settings.appLockEnabled ? (
            <SettingRow
              icon={<KeyRound size={19} color={theme.colors.secondary} />}
              title="Change PIN"
              subtitle="Update your 4–6 digit PIN"
              onPress={() => navigation.navigate('PinSetup', { mode: 'change' })}
              showChevron
              divider
            />
          ) : null}
          <SettingRow
            icon={<Fingerprint size={19} color={theme.colors.success} />}
            title="Biometric Unlock"
            subtitle={
              biometricAvailable
                ? 'Use fingerprint or face unlock'
                : 'Not enrolled on this device'
            }
            divider
            right={
              <Switch
                value={settings.biometricEnabled && biometricAvailable}
                onValueChange={handleToggleBiometric}
                trackColor={{
                  false: theme.colors.borderStrong,
                  true: theme.colors.primary,
                }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <SettingRow
            icon={<Timer size={19} color={theme.colors.warning} />}
            title="Auto-Lock Duration"
            subtitle={getAutoLockLabel(settings.autoLockSeconds)}
            onPress={() => setAutoLockSheetOpen(true)}
            showChevron
            divider
          />
          <SettingRow
            icon={<Clipboard size={19} color={theme.colors.primary} />}
            title="Auto-Clear Sensitive Clipboard"
            subtitle={getClipboardLabel(settings.clipboardClearSeconds)}
            onPress={() => setClipboardSheetOpen(true)}
            showChevron
            divider
          />
          <SettingRow
            icon={<EyeOff size={19} color={theme.colors.accent} />}
            title="Screen Capture Protection"
            subtitle="Block screenshots & app-switcher preview"
            divider
            right={
              <Switch
                value={settings.screenSecurityEnabled}
                onValueChange={v => {
                  updateSetting('screenSecurityEnabled', v).catch(() => {});
                }}
                trackColor={{
                  false: theme.colors.borderStrong,
                  true: theme.colors.primary,
                }}
                thumbColor="#FFFFFF"
              />
            }
          />
        </View>

        <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
          Data Management
        </Text>
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <SettingRow
            icon={<Database size={19} color={theme.colors.primary} />}
            title="Backup & Restore"
            subtitle="Export or import local JSON backups"
            onPress={() => navigation.navigate('BackupRestore')}
            showChevron
          />
          <SettingRow
            icon={<Trash2 size={19} color={theme.colors.danger} />}
            title="Clear All Data"
            subtitle="Delete all categories, items, and fields"
            onPress={() => setClearConfirmOpen(true)}
            danger
            divider
          />
        </View>

        <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
          About
        </Text>
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <SettingRow
            icon={<Shield size={19} color={theme.colors.success} />}
            title="Privacy Policy"
            subtitle="100% offline • Zero data leaves your device"
            onPress={() =>
              setInfoModal({
                title: 'Privacy Policy',
                body:
                  'Info Stack stores all categories, child items, and custom fields exclusively on your Android device inside local app storage.\n\n' +
                  '• Release builds request no internet permission.\n' +
                  '• Password and sensitive fields are encrypted with AES-256-GCM using a hardware-backed Android Keystore key generated on your device.\n' +
                  '• Encrypted backups use PBKDF2-HMAC-SHA256 (120,000 iterations) + AES-256-GCM.\n' +
                  '• Unencrypted backups never include password field values.\n' +
                  '• No analytics, ads, trackers, or cloud servers are used.',
              })
            }
            showChevron
          />
          <SettingRow
            icon={<Info size={19} color={theme.colors.primary} />}
            title="About Info Stack"
            subtitle={`Version ${versionLabel}`}
            onPress={() =>
              setInfoModal({
                title: 'About Info Stack',
                body:
                  `Info Stack — Personal Information Organizer\nVersion: ${versionLabel}\nPackage: ${packageName}\n\n` +
                  'Organize accounts, banking records, contacts, links, and notes using a flexible Category › Item › Custom Field hierarchy.',
              })
            }
            showChevron
            divider
          />
          <SettingRow
            icon={<Star size={19} color="#F59E0B" />}
            title="Rate App"
            onPress={handleRateApp}
            showChevron
            divider
          />
          <SettingRow
            icon={<Share2 size={19} color={theme.colors.secondary} />}
            title="Share App"
            onPress={handleShareApp}
            showChevron
            divider
          />
        </View>
      </ScrollView>

      <ActionSheetModal
        visible={autoLockSheetOpen}
        title="Auto-Lock Duration"
        subtitle="Lock Info Stack after staying in background for:"
        actions={autoLockActions}
        onClose={() => setAutoLockSheetOpen(false)}
      />

      <ActionSheetModal
        visible={clipboardSheetOpen}
        title="Auto-Clear Sensitive Clipboard"
        subtitle="Clear copied passwords automatically after:"
        actions={clipboardActions}
        onClose={() => setClipboardSheetOpen(false)}
      />

      <ConfirmDialog
        visible={clearConfirmOpen}
        title="Clear All Data?"
        message="This permanently deletes every category, child item, and custom field from Info Stack. Make a backup first if you want to keep your records. This cannot be undone."
        confirmLabel="Clear Everything"
        destructive
        onCancel={() => setClearConfirmOpen(false)}
        onConfirm={async () => {
          setClearConfirmOpen(false);
          await clearAllData();
        }}
      />

      <InfoModal
        visible={Boolean(infoModal)}
        title={infoModal?.title ?? ''}
        body={infoModal?.body ?? ''}
        onClose={() => setInfoModal(null)}
      />
    </ScreenContainer>
  );
}

interface SettingRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  right?: React.ReactNode;
  showChevron?: boolean;
  divider?: boolean;
  danger?: boolean;
}

function SettingRow({
  icon,
  title,
  subtitle,
  onPress,
  right,
  showChevron,
  divider,
  danger,
}: SettingRowProps) {
  const { theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      android_ripple={
        onPress ? { color: theme.colors.surfaceAlt } : undefined
      }
      style={[
        styles.row,
        divider
          ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.border }
          : undefined,
      ]}
    >
      <View
        style={[
          styles.rowIcon,
          {
            backgroundColor: danger
              ? theme.colors.dangerSoft
              : theme.colors.surfaceAlt,
          },
        ]}
      >
        {icon}
      </View>
      <View style={styles.rowBody}>
        <Text
          style={[
            styles.rowTitle,
            { color: danger ? theme.colors.danger : theme.colors.text },
          ]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.rowSub, { color: theme.colors.textMuted }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? right : null}
      {showChevron && !right ? (
        <ChevronRight size={18} color={theme.colors.textMuted} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  content: {
    padding: 16,
    paddingBottom: 38,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 8,
    marginTop: 8,
    paddingHorizontal: 4,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 12,
  },
  themeRow: {
    flexDirection: 'row',
    padding: 8,
    gap: 8,
  },
  themeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 12,
    gap: 6,
  },
  themeText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rowBody: {
    flex: 1,
    marginRight: 8,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
});
