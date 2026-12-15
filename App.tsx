import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { RootTabParamList } from './src/navigation/types';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FloatingDockBar } from './src/components/FloatingDockBar';
import { RestTimerProvider } from './src/context/RestTimerContext';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { LogScreen } from './src/screens/LogScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { RanksScreen } from './src/screens/RanksScreen';
import { useWorkoutStore } from './src/store/useWorkoutStore';

const Tab = createBottomTabNavigator<RootTabParamList>();

const HorsePowerTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#0F172A',
    card: '#1E293B',
    text: '#F8FAFC',
    border: '#334155',
    primary: '#67C5AF',
  },
};

function AppContent() {
  const hydrated = useWorkoutStore((s) => s.hydrated);
  const error = useWorkoutStore((s) => s.error);
  const hydrate = useWorkoutStore((s) => s.hydrate);

  useEffect(() => {
    hydrate().catch(() => {
      // Error state is stored in Zustand and rendered below
    });
  }, [hydrate]);

  if (!hydrated) {
    return (
        <View style={styles.center}>
          {error ? (
              <>
                <Text style={styles.errorTitle}>Failed to load database</Text>
                <Text style={styles.errorText}>{error}</Text>
                <Pressable
                    style={styles.retryButton}
                    onPress={() => {
                      hydrate().catch(() => {});
                    }}
                >
                  <Text style={styles.retryButtonText}>Retry</Text>
                </Pressable>
              </>
          ) : (
              <>
                <ActivityIndicator size="large" color="#67C5AF" />
                <Text style={styles.loadingText}>Loading HorsePower...</Text>
              </>
          )}
        </View>
    );
  }

  return (
      <NavigationContainer theme={HorsePowerTheme}>
        <Tab.Navigator
            screenOptions={{
              headerShown: false,
              sceneStyle: { backgroundColor: '#0F172A' },
            }}
            tabBar={(props) => <FloatingDockBar {...props} />}
        >
          <Tab.Screen name="Log" component={LogScreen} />
          <Tab.Screen name="Ranks" component={RanksScreen} />
          <Tab.Screen name="History" component={HistoryScreen} />
          <Tab.Screen name="Profile" component={ProfileScreen} />
        </Tab.Navigator>
      </NavigationContainer>
  );
}

export default function App() {
  return (
      <SafeAreaProvider>
        <RestTimerProvider>
          <StatusBar style="light" />
          <AppContent />
        </RestTimerProvider>
      </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  loadingText: {
    color: '#94A3B8',
    fontSize: 14,
  },
  errorTitle: {
    color: '#F43F5E',
    fontSize: 18,
    fontWeight: '800',
  },
  errorText: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#67C5AF',
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
    marginTop: 4,
  },
  retryButtonText: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '800',
  },
});