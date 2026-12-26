import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from './src/context/ThemeContext';
import { AppNavigator } from './src/navigation/AppNavigator';
import { useInfoStackStore } from './src/store/useInfoStackStore';
import { useAppLockLifecycle } from './src/hooks/useAppLockLifecycle';

function AppBootstrap() {
  const initialize = useInfoStackStore(state => state.initialize);

  useEffect(() => {
    initialize().catch(() => {});
  }, [initialize]);

  useAppLockLifecycle();

  return <AppNavigator />;
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AppBootstrap />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
