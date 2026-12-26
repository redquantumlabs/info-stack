import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Download, Lock, ShieldCheck, Upload } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { useInfoStackStore } from '../../store/useInfoStackStore';
import {
  applyRestore,
  decryptAndParseBackup,
  exportBackup,
  isEncryptedBackupContent,
  ParsedBackup,
  pickBackupDocument,
  validateAndParseBackup,
} from '../../services/backup/backupService';
import { formatDateTime } from '../../utils/format';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { AppHeader } from '../../components/common/AppHeader';
import { AppButton } from '../../components/common/AppButton';
import { BackupPasswordModal } from '../../components/dialogs/BackupPasswordModal';
import { ConfirmDialog } from '../../components/dialogs/ConfirmDialog';

export function BackupRestoreScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation();
  const stats = useInfoStackStore(state => state.stats);
  const refreshAll = useInfoStackStore(state => state.refreshAll);
  const showToast = useInfoStackStore(state => state.showToast);

  const [busy, setBusy] = useState(false);
  const [encryptModalOpen, setEncryptModalOpen] = useState(false);
  const [decryptModalOpen, setDecryptModalOpen] = useState(false);
  const [decryptError, setDecryptError] = useState<string | null>(null);
  const [pendingRaw, setPendingRaw] = useState<{
    name: string;
    content: string;
  } | null>(null);
  const [parsedBackup, setParsedBackup] = useState<ParsedBackup | null>(null);
  const [restoreConfirmMode, setRestoreConfirmMode] = useState<
    'merge' | 'replace' | null
  >(null);

  const handleExportSafe = async () => {
    setBusy(true);
    try {
      const res = await exportBackup({ includeSecrets: false });
      if (res.saved) {
        showToast(
          `Saved ${res.fileName ?? 'backup'} (passwords omitted)`,
          'success',
        );
      }
    } catch (e) {
      showToast(
        e instanceof Error ? e.message : 'Failed to export backup',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportEncrypted = async (password: string) => {
    setBusy(true);
    try {
      const res = await exportBackup({ includeSecrets: true, password });
      setEncryptModalOpen(false);
      if (res.saved) {
        showToast(`Encrypted backup saved (${res.fileName ?? ''})`, 'success');
      }
    } catch (e) {
      showToast(
        e instanceof Error ? e.message : 'Failed to export encrypted backup',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePickRestoreFile = async () => {
    setBusy(true);
    setDecryptError(null);
    try {
      const doc = await pickBackupDocument();
      if (!doc.opened || !doc.content) {
        return;
      }
      const fileName = doc.name ?? 'backup.json';
      if (isEncryptedBackupContent(doc.content)) {
        setPendingRaw({ name: fileName, content: doc.content });
        setDecryptModalOpen(true);
      } else {
        const parsed = validateAndParseBackup(doc.content, fileName, false);
        setParsedBackup(parsed);
      }
    } catch (e) {
      showToast(
        e instanceof Error ? e.message : 'Invalid backup file.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDecryptRestore = async (password: string) => {
    if (!pendingRaw) {
      return;
    }
    setBusy(true);
    setDecryptError(null);
    try {
      const parsed = await decryptAndParseBackup(
        pendingRaw.content,
        pendingRaw.name,
        password,
      );
      setDecryptModalOpen(false);
      setPendingRaw(null);
      setParsedBackup(parsed);
    } catch (e) {
      setDecryptError(
        e instanceof Error
          ? e.message
          : 'Wrong backup password or corrupted file.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!parsedBackup || !restoreConfirmMode) {
      return;
    }
    const mode = restoreConfirmMode;
    setRestoreConfirmMode(null);
    setBusy(true);
    try {
      await applyRestore(parsedBackup.payload, mode);
      await refreshAll();
      setParsedBackup(null);
      showToast(
        mode === 'replace'
          ? 'Backup restored (replaced existing data)'
          : 'Backup merged successfully',
        'success',
      );
    } catch (e) {
      showToast(
        e instanceof Error ? e.message : 'Restore failed safely.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer withBottomInset>
      <AppHeader title="Backup & Restore" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.content}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.cardHeader}>
            <View
              style={[
                styles.iconBox,
                { backgroundColor: theme.colors.primarySoft },
              ]}
            >
              <Download size={20} color={theme.colors.primary} />
            </View>
            <View style={styles.cardHeaderBody}>
              <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
                Export Local Backup
              </Text>
              <Text
                style={[styles.cardSub, { color: theme.colors.textMuted }]}
              >
                {stats.totalCategories} categories • {stats.totalItems} items •{' '}
                {stats.totalFields} fields
              </Text>
            </View>
          </View>

          <Text style={[styles.desc, { color: theme.colors.textSecondary }]}>
            Standard JSON export omits password values for safety. To include
            sensitive fields, choose Encrypted Backup (AES-256-GCM).
          </Text>

          <View style={styles.btnStack}>
            <AppButton
              label="Encrypted Backup (Includes Passwords)"
              icon={<Lock size={17} color="#FFFFFF" />}
              onPress={() => setEncryptModalOpen(true)}
              loading={busy}
              fullWidth
            />
            <AppButton
              label="Standard Backup (Passwords Omitted)"
              variant="secondary"
              icon={<ShieldCheck size={17} color={theme.colors.primary} />}
              onPress={handleExportSafe}
              disabled={busy}
              fullWidth
            />
          </View>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.cardHeader}>
            <View
              style={[
                styles.iconBox,
                { backgroundColor: theme.colors.successSoft },
              ]}
            >
              <Upload size={20} color={theme.colors.success} />
            </View>
            <View style={styles.cardHeaderBody}>
              <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
                Restore from Backup
              </Text>
              <Text
                style={[styles.cardSub, { color: theme.colors.textMuted }]}
              >
                Pick a JSON or encrypted backup file
              </Text>
            </View>
          </View>

          <Text style={[styles.desc, { color: theme.colors.textSecondary }]}>
            Your backup is validated before restoring. You can review its
            summary and choose whether to merge with or replace existing data.
          </Text>

          <AppButton
            label="Select Backup File"
            variant="ghost"
            onPress={handlePickRestoreFile}
            disabled={busy}
            fullWidth
          />
        </View>

        {parsedBackup ? (
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.primary,
                borderWidth: 1.5,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
              Backup Ready to Restore
            </Text>
            <Text
              style={[styles.summaryMeta, { color: theme.colors.textMuted }]}
            >
              File: {parsedBackup.summary.fileName}
              {'\n'}Exported: {formatDateTime(parsedBackup.summary.exportedAt)}
              {'\n'}App Version: {parsedBackup.summary.appVersion}
              {'\n'}Categories: {parsedBackup.summary.categoryCount} • Items:{' '}
              {parsedBackup.summary.itemCount} • Fields:{' '}
              {parsedBackup.summary.fieldCount}
              {'\n'}Protection:{' '}
              {parsedBackup.summary.isEncrypted
                ? 'Encrypted (secrets included)'
                : 'Standard (password values omitted)'}
            </Text>

            <View style={styles.btnStack}>
              <AppButton
                label="Merge with Existing Data"
                onPress={() => setRestoreConfirmMode('merge')}
                fullWidth
              />
              <AppButton
                label="Replace All Existing Data"
                variant="danger"
                onPress={() => setRestoreConfirmMode('replace')}
                fullWidth
              />
              <AppButton
                label="Cancel"
                variant="ghost"
                onPress={() => setParsedBackup(null)}
                fullWidth
              />
            </View>
          </View>
        ) : null}
      </ScrollView>

      <BackupPasswordModal
        visible={encryptModalOpen}
        mode="encrypt"
        loading={busy}
        onSubmit={handleExportEncrypted}
        onCancel={() => setEncryptModalOpen(false)}
      />

      <BackupPasswordModal
        visible={decryptModalOpen}
        mode="decrypt"
        loading={busy}
        error={decryptError}
        onSubmit={handleDecryptRestore}
        onCancel={() => {
          setDecryptModalOpen(false);
          setPendingRaw(null);
          setDecryptError(null);
        }}
      />

      <ConfirmDialog
        visible={Boolean(restoreConfirmMode)}
        title={
          restoreConfirmMode === 'replace'
            ? 'Replace All Data?'
            : 'Merge Backup?'
        }
        message={
          restoreConfirmMode === 'replace'
            ? 'All current categories, items, and fields on this device will be replaced with the backup contents.'
            : 'Matching IDs will be updated safely and new records will be added without deleting unrelated items.'
        }
        confirmLabel={
          restoreConfirmMode === 'replace' ? 'Replace All' : 'Merge Now'
        }
        destructive={restoreConfirmMode === 'replace'}
        onCancel={() => setRestoreConfirmMode(null)}
        onConfirm={handleConfirmRestore}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderBody: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16.5,
    fontWeight: '700',
  },
  cardSub: {
    fontSize: 12.5,
    marginTop: 1,
  },
  desc: {
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 14,
  },
  summaryMeta: {
    fontSize: 13,
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 16,
  },
  btnStack: {
    gap: 10,
  },
});
