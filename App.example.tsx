/**
 * App.tsx — Example integration
 *
 * Shows how to use VeniSplashScreen in your app's entry point.
 *
 * Setup:
 *   npx expo install react-native-webview
 *
 * That's it! No other dependencies needed.
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import VeniSplashScreen from './VeniSplashScreen';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  if (showSplash) {
    return (
      <VeniSplashScreen
        onComplete={() => setShowSplash(false)}
        onEvent={(event) => {
          // Optional: track animation milestones
          console.log('[Splash]', event.type, event.data);

          // Available events:
          // 'splash_started'    — animation begins
          // 'page_transition'   — page 1 → page 2 transition
          // 'splash_ready'      — all elements visible, button active
          // 'splash_complete'   — user tapped "Başla!"
        }}
      />
    );
  }

  // Your main app starts here
  return (
    <View style={styles.main}>
      <Text style={styles.text}>Ana Uygulama</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  main: {
    flex: 1,
    backgroundColor: '#FAFBF7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 24,
    fontWeight: '600',
    color: '#03594D',
  },
});
