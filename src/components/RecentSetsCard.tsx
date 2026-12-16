import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WorkoutSetWithExercise } from '../db/repositories';
import { WeightUnit } from '../types';
import {
    formatDuration,
    formatWeight,
    toDisplayWeight,
} from '../utils/units';

export function formatLoggedSetWeight(
    set: WorkoutSetWithExercise,
    unit: WeightUnit,
): string {
    if (set.exerciseLoadType === 'bodyweight_plus') {
        if (set.weightKg > 0) return `BW + ${formatWeight(set.weightKg, unit)}`;
        if (set.weightKg < 0)
            return `BW - ${formatWeight(Math.abs(set.weightKg), unit)}`;
        return 'BW';
    }
    if (set.exerciseLoadType === 'dumbbell_single') {
        return `${toDisplayWeight(set.weightKg, unit)} ${unit}/hand`;
    }
    return formatWeight(set.weightKg, unit);
}

export function formatReps(reps: number): string {
    return reps === 1 ? '1 rep' : `${reps} reps`;
}

function formatRecentSetSummary(
    set: WorkoutSetWithExercise,
    unit: WeightUnit,
): string {
    if (
        set.exerciseTrackingMode === 'duration' ||
        set.durationSeconds !== null
    ) {
        const durText = formatDuration(set.durationSeconds ?? 0);
        const addedText =
            set.weightKg > 0 ? ` · +${formatWeight(set.weightKg, unit)}` : '';
        return `${durText}${addedText} · Timed`;
    }

    return `${formatLoggedSetWeight(set, unit)} × ${formatReps(set.reps)} · Est. 1RM: ${formatWeight(set.estimated1RmKg, unit)} · @ ${formatWeight(set.bodyweightKg, unit)} BW`;
}

interface RecentSetsCardProps {
    recentSets: WorkoutSetWithExercise[];
    unit: WeightUnit;
    onDeleteSet: (set: WorkoutSetWithExercise) => void;
}

export function RecentSetsCard({
                                   recentSets,
                                   unit,
                                   onDeleteSet,
                               }: RecentSetsCardProps) {
    return (
        <View style={styles.card}>
            <Text style={styles.sectionTitle}>RECENT SETS</Text>

            {recentSets.length === 0 ? (
                <Text style={styles.emptyText}>
                    No sets logged yet. Enter a lift above to calculate your
                    rank.
                </Text>
            ) : (
                recentSets.slice(0, 8).map((set) => (
                    <View key={set.id} style={styles.setRow}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.setExercise}>
                                {set.exerciseName}
                            </Text>
                            <Text style={styles.setDetails}>
                                {formatRecentSetSummary(set, unit)}
                            </Text>
                        </View>

                        <Pressable
                            style={styles.deleteButton}
                            onPress={() => onDeleteSet(set)}
                            hitSlop={6}
                        >
                            <Text style={styles.deleteButtonText}>✕</Text>
                        </Pressable>
                    </View>
                ))
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: '#1E293B',
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: '#334155',
        gap: 10,
    },
    sectionTitle: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 0.8,
    },
    emptyText: {
        color: '#64748B',
        fontSize: 13,
    },
    setRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        borderTopWidth: 1,
        borderTopColor: '#334155',
        gap: 10,
    },
    setExercise: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: '700',
    },
    setDetails: {
        color: '#94A3B8',
        fontSize: 13,
        marginTop: 2,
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
});