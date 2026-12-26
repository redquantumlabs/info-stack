import React from 'react';
import { StyleSheet } from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackParamList } from '../types';
import { useTheme } from '../context/ThemeContext';
import { useInfoStackStore } from '../store/useInfoStackStore';
import { BottomTabNavigator } from './BottomTabNavigator';
import { CategoryFormScreen } from '../screens/Category/CategoryFormScreen';
import { CategoryDetailScreen } from '../screens/Category/CategoryDetailScreen';
import { ItemFormScreen } from '../screens/Item/ItemFormScreen';
import { ItemDetailScreen } from '../screens/Item/ItemDetailScreen';
import { FieldFormScreen } from '../screens/Item/FieldFormScreen';
import { PinSetupScreen } from '../screens/Settings/PinSetupScreen';
import { BackupRestoreScreen } from '../screens/Settings/BackupRestoreScreen';
import { AppLockScreen } from '../screens/Lock/AppLockScreen';
import { ToastBanner } from '../components/common/ToastBanner';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator() {
  const { theme } = useTheme();
  const isLocked = useInfoStackStore(state => state.isLocked);
  const initialized = useInfoStackStore(state => state.initialized);

  const navTheme = {
    ...(theme.isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(theme.isDark ? DarkTheme.colors : DefaultTheme.colors),
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.text,
      border: theme.colors.border,
      notification: theme.colors.accent,
    },
  };

  if (!initialized) {
    return null;
  }

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safeRoot, { backgroundColor: theme.colors.tabBar }]}
    >
      <NavigationContainer theme={navTheme}>
        <Stack.Navigator
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            contentStyle: { backgroundColor: theme.colors.background },
          }}
        >
          <Stack.Screen name="MainTabs" component={BottomTabNavigator} />
          <Stack.Screen name="CategoryForm" component={CategoryFormScreen} />
          <Stack.Screen name="CategoryDetail" component={CategoryDetailScreen} />
          <Stack.Screen name="ItemForm" component={ItemFormScreen} />
          <Stack.Screen name="ItemDetail" component={ItemDetailScreen} />
          <Stack.Screen name="FieldForm" component={FieldFormScreen} />
          <Stack.Screen name="PinSetup" component={PinSetupScreen} />
          <Stack.Screen name="BackupRestore" component={BackupRestoreScreen} />
        </Stack.Navigator>
        {isLocked ? <AppLockScreen /> : null}
        <ToastBanner />
      </NavigationContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
  },
});
