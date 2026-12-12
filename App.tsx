import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { initDatabase } from './src/db/database';
import { HomeScreen } from './src/screens/HomeScreen';

export default function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    initDatabase()
        .then(() => {
          if (mounted) {
            setReady(true);
          }
        })
        .catch((err: unknown) => {
          if (mounted) {
            setError(err instanceof Error ? err.message : String(err));
          }
        });

    return () => {
      mounted = false;
    };
  }, []);

  if (error) {
    return (
        <View style={styles.center}>
          <Text style={styles.errorTitle}>Failed to initialize database</Text>
          <Text style={styles.errorBody}>{error}</Text>
        </View>
    );
  }

  if (!ready) {
    return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#67C5AF" />
        </View>
    );
  }

  return <HomeScreen />;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  errorTitle: {
    color: '#F43F5E',
    fontSize: 16,
    fontWeight: '700',
  },
  errorBody: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
  },
});