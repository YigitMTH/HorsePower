import { Ionicons } from '@expo/vector-icons';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import React, { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import {
    useRestTimerControls,
    useRestTimerTick,
} from '../context/RestTimerContext';
import {
    DOCK_HEIGHT,
    TIMER_BAR_GAP,
    TIMER_BAR_HEIGHT,
    useDockInset,
} from '../hooks/useDockInset';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const TAB_ICONS: Record<string, { active: IoniconName; inactive: IoniconName }> = {
    Log: { active: 'barbell', inactive: 'barbell-outline' },
    Ranks: { active: 'trophy', inactive: 'trophy-outline' },
    History: { active: 'calendar', inactive: 'calendar-outline' },
    Profile: { active: 'person', inactive: 'person-outline' },
};

function formatCountdown(seconds: number): string {
    const safe = Math.max(0, seconds);
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function RestTimerStrip() {
    const { isRunning, addSeconds, stopTimer } = useRestTimerControls();
    const { remainingSeconds, totalSeconds } = useRestTimerTick();

    if (!isRunning) {
        return null;
    }

    const ratio =
        totalSeconds > 0
            ? Math.min(1, Math.max(0, remainingSeconds / totalSeconds))
            : 0;

    return (
        <View style={styles.timerStrip}>
            <View style={styles.timerProgressTrack}>
                <View
                    style={[
                        styles.timerProgressFill,
                        { width: `${Math.round(ratio * 100)}%` },
                    ]}
                />
            </View>

            <View style={styles.timerRow}>
                <View style={styles.timerLeft}>
                    <Ionicons name="timer-outline" size={16} color="#67C5AF" />
                    <Text style={styles.timerLabel}>REST</Text>
                    <Text style={styles.timerDigits}>
                        {formatCountdown(remainingSeconds)}
                    </Text>
                </View>

                <View style={styles.timerActions}>
                    <Pressable
                        style={styles.timerChipButton}
                        onPress={() => addSeconds(15)}
                        hitSlop={6}
                    >
                        <Text style={styles.timerChipText}>+15s</Text>
                    </Pressable>

                    <Pressable
                        style={styles.timerCloseButton}
                        onPress={stopTimer}
                        hitSlop={6}
                    >
                        <Ionicons name="close" size={16} color="#CBD5E1" />
                    </Pressable>
                </View>
            </View>
        </View>
    );
}

export function FloatingDockBar({
                                    state,
                                    descriptors,
                                    navigation,
                                }: BottomTabBarProps) {
    const { bottomInset, dockBottomOffset } = useDockInset();
    const [keyboardVisible, setKeyboardVisible] = useState(false);

    useEffect(() => {
        const showSub = Keyboard.addListener('keyboardDidShow', () => {
            setKeyboardVisible(true);
        });
        const hideSub = Keyboard.addListener('keyboardDidHide', () => {
            setKeyboardVisible(false);
        });

        return () => {
            showSub.remove();
            hideSub.remove();
        };
    }, []);

    if (keyboardVisible) {
        return null;
    }

    return (
        <View pointerEvents="box-none" style={styles.root}>
            {/* Opaque bottom shield prevents scrolled text from peeking under Android nav bar */}
            <View
                pointerEvents="none"
                style={[
                    styles.bottomShield,
                    { height: Math.max(bottomInset, 12) + 8 },
                ]}
            />

            <View
                pointerEvents="box-none"
                style={[styles.overlay, { paddingBottom: dockBottomOffset }]}
            >
                <RestTimerStrip />

                <View style={styles.dockPill}>
                    {state.routes.map((route, index) => {
                        const { options } = descriptors[route.key];
                        const isFocused = state.index === index;
                        const label =
                            typeof options.tabBarLabel === 'string'
                                ? options.tabBarLabel
                                : options.title ?? route.name;

                        const icons = TAB_ICONS[route.name] ?? {
                            active: 'ellipse',
                            inactive: 'ellipse-outline',
                        };

                        const onPress = () => {
                            const event = navigation.emit({
                                type: 'tabPress',
                                target: route.key,
                                canPreventDefault: true,
                            });

                            if (!isFocused && !event.defaultPrevented) {
                                navigation.navigate(route.name, route.params);
                            }
                        };

                        const onLongPress = () => {
                            navigation.emit({
                                type: 'tabLongPress',
                                target: route.key,
                            });
                        };

                        return (
                            <Pressable
                                key={route.key}
                                accessibilityRole="button"
                                accessibilityState={isFocused ? { selected: true } : {}}
                                accessibilityLabel={options.tabBarAccessibilityLabel}
                                onPress={onPress}
                                onLongPress={onLongPress}
                                style={[
                                    styles.tabItem,
                                    isFocused && styles.tabItemActive,
                                ]}
                            >
                                <Ionicons
                                    name={isFocused ? icons.active : icons.inactive}
                                    size={20}
                                    color={isFocused ? '#67C5AF' : '#94A3B8'}
                                />
                                <Text
                                    style={[
                                        styles.tabLabel,
                                        isFocused && styles.tabLabelActive,
                                    ]}
                                >
                                    {label}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
    },
    bottomShield: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: '#0F172AF2',
    },
    overlay: {
        paddingHorizontal: 16,
        gap: TIMER_BAR_GAP,
    },
    timerStrip: {
        height: TIMER_BAR_HEIGHT,
        backgroundColor: '#162033',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: '#67C5AF66',
        overflow: 'hidden',
        justifyContent: 'center',
        elevation: 10,
        shadowColor: '#000',
        shadowOpacity: 0.4,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
    },
    timerProgressTrack: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 3,
        backgroundColor: '#0F172A',
    },
    timerProgressFill: {
        height: '100%',
        backgroundColor: '#67C5AF',
    },
    timerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
    },
    timerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    timerLabel: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.8,
    },
    timerDigits: {
        color: '#F8FAFC',
        fontSize: 16,
        fontWeight: '800',
        fontVariant: ['tabular-nums'],
    },
    timerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    timerChipButton: {
        backgroundColor: '#67C5AF22',
        borderWidth: 1,
        borderColor: '#67C5AF66',
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    timerChipText: {
        color: '#67C5AF',
        fontSize: 12,
        fontWeight: '800',
    },
    timerCloseButton: {
        backgroundColor: '#0F172A',
        borderRadius: 8,
        padding: 5,
    },
    dockPill: {
        height: DOCK_HEIGHT,
        backgroundColor: '#162033',
        borderRadius: 22,
        borderWidth: 1,
        borderColor: '#334155',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 6,
        gap: 4,
        elevation: 14,
        shadowColor: '#000',
        shadowOpacity: 0.48,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
    },
    tabItem: {
        flex: 1,
        height: 50,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
    },
    tabItemActive: {
        backgroundColor: '#67C5AF1F',
    },
    tabLabel: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '700',
    },
    tabLabelActive: {
        color: '#67C5AF',
    },
});