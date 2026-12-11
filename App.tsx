import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
      <View style={styles.container}>
        <Text style={styles.title}>HORSEPOWER</Text>
        <Text style={styles.sub}>v0.1.0 — Online</Text>
        <StatusBar style="light" />
      </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0E1116',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#67C5AF',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 3,
  },
  sub: {
    color: '#8B949E',
    marginTop: 8,
    fontSize: 14,
  },
});