import React, { useMemo, useState } from 'react';
import {
    Alert,
    FlatList,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { ScreenShell } from '../components/ScreenShell';
import { calculateSet1RM } from '../engine/rankEngine';
import { useDockInset } from '../hooks/useDockInset';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { Exercise, LoadType, WorkoutSet } from '../types';

type HistoryMode = 'logbook' | 'templates';

function formatWeightByLoadType(weightKg: number, loadType: LoadType): string {
    if (loadType === 'bodyweight_plus') {
        if (weightKg > 0) return `BW + ${weightKg} kg`;
        if (weightKg < 0) return `BW - ${Math.abs(weightKg)} kg`;
        return 'BW';
    }
    if (loadType === 'dumbbell_single') {
        return `${weightKg} kg/hand`;
    }
    return `${weightKg} kg`;
}

function formatReps(reps: number): string {
    return reps === 1 ? '1 rep' : `${reps} reps`;
}

function formatTimestamp(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function HistoryScreen() {
    const [mode, setMode] = useState<HistoryMode>('logbook');
    const allSets = useWorkoutStore((s) => s.allSets);
    const exercises = useWorkoutStore((s) => s.exercises);
    const deleteSet = useWorkoutStore((s) => s.deleteSet);
    const { contentBottomPadding } = useDockInset();

    const exerciseById = useMemo(() => {
        const map = new Map<number, Exercise>();
        for (const ex of exercises) {
            map.set(ex.id, ex);
        }
        return map;
    }, [exercises]);

    const confirmDelete = (set: WorkoutSet, exerciseName: string, loadType: LoadType) => {
        Alert.alert(
            'Delete Set',
            `Remove ${exerciseName} (${formatWeightByLoadType(set.weightKg, loadType)} × ${formatReps(set.reps)})?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await deleteSet(set.id);
                        } catch (err) {
                            Alert.alert('Delete Failed', String(err));
                        }
                    },
                },
            ],
        );
    };

    return (
        <ScreenShell>
            <View style={styles.topHeader}>
                <Text style={styles.screenTitle}>History & Plan</Text>

                <View style={styles.segmented}>
                    <Pressable
                        style={[
                            styles.segmentButton,
                            mode === 'logbook' && styles.segmentButtonActive,
                        ]}
                        onPress={() => setMode('logbook')}
                    >
                        <Text
                            style={[
                                styles.segmentText,
                                mode === 'logbook' && styles.segmentTextActive,
                            ]}
                        >
                            Logbook ({allSets.length})
                        </Text>
                    </Pressable>

                    <Pressable
                        style={[
                            styles.segmentButton,
                            mode === 'templates' && styles.segmentButtonActive,
                        ]}
                        onPress={() => setMode('templates')}
                    >
                        <Text
                            style={[
                                styles.segmentText,
                                mode === 'templates' && styles.segmentTextActive,
                            ]}
                        >
                            Templates
                        </Text>
                    </Pressable>
                </View>
            </View>

            {mode === 'logbook' ? (
                <FlatList
                    data={allSets}
                    keyExtractor={(item) => String(item.id)}
                    contentContainerStyle={[
                        styles.listContent,
                        { paddingBottom: contentBottomPadding },
                    ]}
                    ListEmptyComponent={
                        <View style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>No sets recorded yet</Text>
                            <Text style={styles.emptyText}>
                                Logged sets from the Log tab will appear here in chronological
                                order.
                            </Text>
                        </View>
                    }
                    renderItem={({ item }) => {
                        const ex = exerciseById.get(item.exerciseId);
                        const exerciseName = ex?.name ?? `Exercise #${item.exerciseId}`;
                        const loadType: LoadType = ex?.loadType ?? 'barbell';
                        const live1Rm = calculateSet1RM(
                            item.weightKg,
                            item.reps,
                            loadType,
                            item.bodyweightKg,
                        );

                        return (
                            <View style={styles.setCard}>
                                <View style={{ flex: 1 }}>
                                    <View style={styles.setHeaderRow}>
                                        <Text style={styles.setExercise}>
                                            {exerciseName}
                                        </Text>
                                        <Text style={styles.setDate}>
                                            {formatTimestamp(item.performedAt)}
                                        </Text>
                                    </View>
                                    <Text style={styles.setDetails}>
                                        {formatWeightByLoadType(item.weightKg, loadType)} ×{' '}
                                        {formatReps(item.reps)} · Est. 1RM: {live1Rm} kg · @{' '}
                                        {item.bodyweightKg} kg BW
                                    </Text>
                                </View>

                                <Pressable
                                    style={styles.deleteButton}
                                    onPress={() =>
                                        confirmDelete(item, exerciseName, loadType)
                                    }
                                    hitSlop={6}
                                >
                                    <Text style={styles.deleteButtonText}>✕</Text>
                                </Pressable>
                            </View>
                        );
                    }}
                />
            ) : (
                <ScrollView
                    contentContainerStyle={[
                        styles.listContent,
                        { paddingBottom: contentBottomPadding },
                    ]}
                >
                    <View style={styles.emptyCard}>
                        <Text style={styles.emptyTitle}>Weekly Workout Templates</Text>
                        <Text style={styles.emptyText}>
                            Push / Pull / Legs and custom weekly routines (with target rep
                            ranges and default rest timers) are queued for v0.2.0 Phase 2.
                        </Text>
                    </View>
                </ScrollView>
            )}
        </ScreenShell>
    );
}

const styles = StyleSheet.create({
    topHeader: {
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 10,
        gap: 12,
    },
    screenTitle: {
        color: '#F8FAFC',
        fontSize: 26,
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    segmented: {
        flexDirection: 'row',
        backgroundColor: '#1E293B',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 4,
        gap: 4,
    },
    segmentButton: {
        flex: 1,
        paddingVertical: 8,
        borderRadius: 9,
        alignItems: 'center',
    },
    segmentButtonActive: {
        backgroundColor: '#67C5AF22',
        borderWidth: 1,
        borderColor: '#67C5AF66',
    },
    segmentText: {
        color: '#94A3B8',
        fontSize: 13,
        fontWeight: '700',
    },
    segmentTextActive: {
        color: '#67C5AF',
    },
    listContent: {
        paddingHorizontal: 16,
        paddingTop: 4,
        gap: 10,
    },
    setCard: {
        backgroundColor: '#1E293B',
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: '#334155',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    setHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
    },
    setExercise: {
        color: '#F8FAFC',
        fontSize: 15,
        fontWeight: '700',
        flex: 1,
    },
    setDate: {
        color: '#64748B',
        fontSize: 11,
        fontWeight: '600',
    },
    setDetails: {
        color: '#94A3B8',
        fontSize: 13,
        marginTop: 4,
    },
    deleteButton: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        backgroundColor: '#0F172A',
    },
    deleteButtonText: {
        color: '#94A3B8',
        fontSize: 13,
        fontWeight: '700',
    },
    emptyCard: {
        backgroundColor: '#1E293B',
        borderRadius: 14,
        padding: 16,
        borderWidth: 1,
        borderColor: '#334155',
        gap: 6,
    },
    emptyTitle: {
        color: '#F8FAFC',
        fontSize: 16,
        fontWeight: '800',
    },
    emptyText: {
        color: '#94A3B8',
        fontSize: 13,
        lineHeight: 19,
    },
});