import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { hasDurationStandard } from '../data/exerciseAnatomy';
import {
    LOAD_TYPE_LABELS,
    MUSCLE_GROUP_LABELS,
    RANK_SLOT_LABELS,
} from '../data/rankStandards';
import { Exercise, RankResult, WeightUnit } from '../types';
import { formatDuration, formatWeight } from '../utils/units';

interface ActiveExerciseCardProps {
    exercise: Exercise;
    activeRank?: RankResult;
    bestDurationSecs: number;
    setCount: number;
    bodyweightKg: number;
    unit: WeightUnit;
}

export function ActiveExerciseCard({
                                       exercise,
                                       activeRank,
                                       bestDurationSecs,
                                       setCount,
                                       bodyweightKg,
                                       unit,
                                   }: ActiveExerciseCardProps) {
    const isDurationMode = exercise.trackingMode === 'duration';

    if (isDurationMode) {
        const isRankedHold = hasDurationStandard(exercise.slug);
        const effSecs = activeRank?.effectiveDurationSeconds ?? 0;
        const showEffNote =
            isRankedHold && bestDurationSecs > 0 && effSecs > bestDurationSecs;

        return (
            <View style={styles.card}>
                <View style={styles.rankHeader}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.exerciseTitle}>
                            {exercise.name}
                        </Text>
                        <Text style={styles.exerciseMeta}>
                            {MUSCLE_GROUP_LABELS[exercise.muscleGroup]} ·{' '}
                            {isRankedHold
                                ? 'Isometric Hold (Body Map Ranked)'
                                : 'Timed Conditioning (Unranked)'}
                        </Text>
                        <Text style={styles.rankStats}>
                            Best Duration:{' '}
                            <Text style={styles.highlightValue}>
                                {bestDurationSecs > 0
                                    ? formatDuration(bestDurationSecs)
                                    : '—'}
                            </Text>
                            {showEffNote
                                ? ` (${formatDuration(effSecs)} eff.)`
                                : ''}{' '}
                            · {setCount} {setCount === 1 ? 'entry' : 'entries'}
                        </Text>
                    </View>

                    {isRankedHold && activeRank ? (
                        <View
                            style={[
                                styles.tierPill,
                                {
                                    backgroundColor: `${activeRank.tier.color}22`,
                                    borderColor: activeRank.tier.color,
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.tierPillText,
                                    { color: activeRank.tier.color },
                                ]}
                            >
                                Tier {activeRank.tier.level} ·{' '}
                                {activeRank.tier.name}
                            </Text>
                        </View>
                    ) : (
                        <View style={styles.durationBadge}>
                            <Ionicons
                                name="time-outline"
                                size={14}
                                color="#60A5FA"
                            />
                            <Text style={styles.durationBadgeText}>
                                Duration
                            </Text>
                        </View>
                    )}
                </View>

                {isRankedHold && activeRank && (
                    <>
                        <View style={styles.progressTrack}>
                            <View
                                style={[
                                    styles.progressFill,
                                    {
                                        width: `${Math.round(activeRank.progressToNext * 100)}%`,
                                        backgroundColor: activeRank.tier.color,
                                    },
                                ]}
                            />
                        </View>

                        <View style={styles.progressFooter}>
                            <Text style={styles.progressText}>
                                {Math.round(activeRank.progressToNext * 100)}%
                            </Text>
                            <Text style={styles.progressText}>
                                {activeRank.nextTier
                                    ? `Next: ${activeRank.nextTier.name} (+${formatDuration(activeRank.secondsToNextTier ?? 0)})`
                                    : 'Max Tier Reached'}
                            </Text>
                        </View>
                    </>
                )}
            </View>
        );
    }

    if (!activeRank) return null;

    return (
        <View style={styles.card}>
            <View style={styles.rankHeader}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.exerciseTitle}>{exercise.name}</Text>
                    <Text style={styles.exerciseMeta}>
                        {exercise.rankSlot
                            ? RANK_SLOT_LABELS[exercise.rankSlot]
                            : `${MUSCLE_GROUP_LABELS[exercise.muscleGroup]} · Unranked (PR only)`}{' '}
                        · {LOAD_TYPE_LABELS[exercise.loadType]}
                    </Text>
                    <Text style={styles.rankStats}>
                        Best Est. 1RM:{' '}
                        <Text style={styles.highlightValue}>
                            {formatWeight(activeRank.estimated1RmKg, unit)}
                        </Text>{' '}
                        ({activeRank.bodyweightRatio}x BW)
                    </Text>
                </View>

                {exercise.rankSlot && (
                    <View
                        style={[
                            styles.tierPill,
                            {
                                backgroundColor: `${activeRank.tier.color}22`,
                                borderColor: activeRank.tier.color,
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.tierPillText,
                                { color: activeRank.tier.color },
                            ]}
                        >
                            Tier {activeRank.tier.level} ·{' '}
                            {activeRank.tier.name}
                        </Text>
                    </View>
                )}
            </View>

            {exercise.rankSlot && (
                <>
                    <View style={styles.progressTrack}>
                        <View
                            style={[
                                styles.progressFill,
                                {
                                    width: `${Math.round(activeRank.progressToNext * 100)}%`,
                                    backgroundColor: activeRank.tier.color,
                                },
                            ]}
                        />
                    </View>

                    <View style={styles.progressFooter}>
                        <Text style={styles.progressText}>
                            {Math.round(activeRank.progressToNext * 100)}%
                        </Text>
                        <Text style={styles.progressText}>
                            {activeRank.nextTier
                                ? activeRank.kgToNextTier > 0
                                    ? `Next: ${activeRank.nextTier.name} (+${formatWeight(activeRank.kgToNextTier, unit)} 1RM)`
                                    : `At ${formatWeight(bodyweightKg, unit)} BW, log a set to promote`
                                : 'Max Tier Reached'}
                        </Text>
                    </View>
                </>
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
    rankHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 10,
    },
    exerciseTitle: {
        color: '#F8FAFC',
        fontSize: 18,
        fontWeight: '800',
    },
    exerciseMeta: {
        color: '#64748B',
        fontSize: 12,
        fontWeight: '600',
        marginTop: 2,
    },
    rankStats: {
        color: '#94A3B8',
        fontSize: 13,
        marginTop: 4,
    },
    highlightValue: {
        color: '#F8FAFC',
        fontWeight: '700',
    },
    tierPill: {
        borderWidth: 1,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    tierPillText: {
        fontSize: 12,
        fontWeight: '800',
    },
    durationBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: '#60A5FA1A',
        borderWidth: 1,
        borderColor: '#60A5FA66',
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    durationBadgeText: {
        color: '#60A5FA',
        fontSize: 12,
        fontWeight: '800',
    },
    progressTrack: {
        height: 10,
        borderRadius: 999,
        backgroundColor: '#0F172A',
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: 999,
    },
    progressFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 8,
    },
    progressText: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '600',
    },
});