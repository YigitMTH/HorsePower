import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const TOP_BUFFER = 8;

interface ScreenShellProps {
    children: React.ReactNode;
}

/**
 * Wraps each tab screen with an opaque top safe-area cap (+8px breathing room)
 * so scrolled content never collides with Android/MIUI status bar icons.
 */
export function ScreenShell({ children }: ScreenShellProps) {
    const insets = useSafeAreaInsets();

    return (
        <View style={styles.root}>
            <View style={[styles.statusBarCap, { height: insets.top + TOP_BUFFER }]} />
            <View style={styles.body}>{children}</View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: '#0F172A',
    },
    statusBarCap: {
        backgroundColor: '#0F172A',
        zIndex: 10,
    },
    body: {
        flex: 1,
    },
});