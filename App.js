import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import RootNavigator from './src/navigation/RootNavigator';
import { Colors } from './src/theme/colors';
import { VehicleDataProvider } from './src/context/VehicleDataContext';
import { HealthStateProvider } from './src/context/HealthStateContext';
import NotificationToast from './src/components/NotificationToast';

// Custom dark theme navigation config matching design system
const CustomDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: Colors.background,
    card: Colors.surfaceContainer,
    text: Colors.onSurface,
    border: Colors.borderGlass,
    primary: Colors.primary,
  },
};

export default function App() {
  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: Colors.background }}>
      <StatusBar style="light" />
      <VehicleDataProvider>
        <HealthStateProvider>
          <NavigationContainer theme={CustomDarkTheme}>
            <RootNavigator />
          </NavigationContainer>
          <NotificationToast />
        </HealthStateProvider>
      </VehicleDataProvider>
    </SafeAreaProvider>
  );
}
