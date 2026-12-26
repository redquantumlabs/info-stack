import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { useTheme } from '../../context/ThemeContext';

interface AppTextInputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  helper?: string;
  rightElement?: React.ReactNode;
}

export function AppTextInput({
  label,
  error,
  helper,
  rightElement,
  multiline,
  style,
  ...rest
}: AppTextInputProps) {
  const { theme } = useTheme();

  return (
    <View style={styles.container}>
      {label ? (
        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: theme.colors.surface,
            borderColor: error ? theme.colors.danger : theme.colors.borderStrong,
            borderRadius: theme.radius.md,
            minHeight: multiline ? 112 : 50,
            alignItems: multiline ? 'flex-start' : 'center',
          },
        ]}
      >
        <TextInput
          placeholderTextColor={theme.colors.textMuted}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          style={[
            styles.input,
            {
              color: theme.colors.text,
              minHeight: multiline ? 96 : 48,
              paddingTop: multiline ? 12 : 0,
              paddingBottom: multiline ? 12 : 0,
            },
            style,
          ]}
          {...rest}
        />
        {rightElement ? <View style={styles.right}>{rightElement}</View> : null}
      </View>
      {error ? (
        <Text style={[styles.error, { color: theme.colors.danger }]}>
          {error}
        </Text>
      ) : helper ? (
        <Text style={[styles.helper, { color: theme.colors.textMuted }]}>
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 7,
  },
  inputWrap: {
    flexDirection: 'row',
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  right: {
    marginLeft: 8,
  },
  error: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 5,
  },
  helper: {
    fontSize: 12,
    marginTop: 5,
  },
});
