import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import React, { useEffect, useMemo, useState } from 'react';
import { RootTabParamList } from '../navigation/types';
import {
    Alert,
    Keyboard,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { ScreenShell } from '../components/ScreenShell';
import { useRestTimerControls } from '../context/RestTimerContext';
import {
    LOAD_TYPE_LABELS,
    MAX_EPLEY_RANK_REPS,
    RANK_SLOT_LABELS,
} from '../data/rankStandards';
import { WorkoutSetWithExercise } from '../db/repositories';
import { useDockInset } from '../hooks/useDockInset';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { LoadType } from '../types';

const REST_PRESETS = [60, 90, 120, 180];

function parseDecimal(raw: string): number {
    const normalized = raw.trim().replace(',', '.');
    return Number.parseFloat(normalized);
}

function getWeightInputMeta(
    loadType: LoadType,
    isAssisted: boolean,
): { label: string; placeholder: string } {
    switch (loadType) {
        case 'dumbbell_single':
            return { label: 'Weight per hand (kg)', placeholder: '25' };
        case 'bodyweight_plus':
            return isAssisted
                ? { label: 'Assisted Weight (kg)', placeholder: '20' }
                : { label: 'Added Weight (kg)', placeholder: '0' };
        case 'barbell':
        case 'machine':
        default:
            return { label: 'Weight (kg)', placeholder: '100' };
    }
}

function formatLoggedSetWeight(set: WorkoutSetWithExercise): string {
    if (set.exerciseLoadType === 'bodyweight_plus') {
        if (set.weightKg > 0) return `BW + ${set.weightKg} kg`;
        if (set.weightKg < 0) return `BW - ${Math.abs(set.weightKg)} kg`;
        return 'BW';
    }
    if (set.exerciseLoadType === 'dumbbell_single') {
        return `${set.weightKg} kg/hand`;
    }
    return `${set.weightKg} kg`;
}

function formatReps(reps: number): string {
    return reps === 1 ? '1 rep' : `${reps} reps`;
}

type Props = BottomTabScreenProps<RootTabParamList, 'Log'>;

export function LogScreen({ route }: Props) {
    const profile = useWorkoutStore((s) => s.profile);
    const exercises = useWorkoutStore((s) => s.exercises);
    const recentSets = useWorkoutStore((s) => s.recentSets);
    const exerciseRanks = useWorkoutStore((s) => s.exerciseRanks);
    const overallRank = useWorkoutStore((s) => s.overallRank);
    const logSet = useWorkoutStore((s) => s.logSet);
    const deleteSet = useWorkoutStore((s) => s.deleteSet);

    const { startTimer } = useRestTimerControls();
    const { contentBottomPadding } = useDockInset();

    const [selectedSlug, setSelectedSlug] = useState<string>('bench-press');
    const [weightInput, setWeightInput] = useState<string>('');
    const [repsInput, setRepsInput] = useState<string>('');
    const [isAssisted, setIsAssisted] = useState<boolean>(false);
    const [saving, setSaving] = useState<boolean>(false);
    useEffect(() => {
        const incomingSlug = route.params?.exerciseSlug;
        if (incomingSlug) {
            setSelectedSlug(incomingSlug);
            setIsAssisted(false);
        }
    }, [route.params?.exerciseSlug, route.params?.ts]);

    const selectedExercise = useMemo(
        () => exercises.find((e) => e.slug === selectedSlug) ?? exercises[0] ?? null,
        [exercises, selectedSlug],
    );

    const activeRank = selectedExercise
        ? exerciseRanks[selectedExercise.slug]
        : undefined;

    const isBodyweightPlus = selectedExercise?.loadType === 'bodyweight_plus';

    const weightFieldMeta = selectedExercise
        ? getWeightInputMeta(selectedExercise.loadType, isAssisted)
        : { label: 'Weight (kg)', placeholder: '100' };

    const parsedRepsPreview = Number.parseInt(repsInput.trim(), 10);
    const showHighRepHint =
        Number.isInteger(parsedRepsPreview) &&
        parsedRepsPreview > MAX_EPLEY_RANK_REPS;

    const handleLogSet = async () => {
        if (!selectedExercise || !profile || saving) return;

        const rawWeight =
            isBodyweightPlus && weightInput.trim() === ''
                ? 0
                : parseDecimal(weightInput);
        const reps = Number.parseInt(repsInput.trim(), 10);

        const signedWeightKg = isBodyweightPlus
            ? isAssisted
                ? -Math.abs(rawWeight)
                : Math.abs(rawWeight)
            : rawWeight;

        const isValidWeight = isBodyweightPlus
            ? Number.isFinite(rawWeight) &&
            rawWeight >= 0 &&
            rawWeight <= 1500 &&
            profile.bodyweightKg + signedWeightKg > 0
            : Number.isFinite(rawWeight) && rawWeight > 0 && rawWeight <= 1500;

        if (!isValidWeight) {
            Alert.alert(
                'Invalid Weight',
                isBodyweightPlus
                    ? 'Enter a non-negative kg value (total load after assistance must stay above 0 kg).'
                    : 'Enter a valid weight in kg.',
            );
            return;
        }

        if (!Number.isInteger(reps) || reps <= 0 || reps > 100) {
            Alert.alert('Invalid Reps', 'Enter a whole number of reps (1-100).');
            return;
        }

        setSaving(true);
        Keyboard.dismiss();

        try {
            await logSet({
                exerciseId: selectedExercise.id,
                weightKg: signedWeightKg,
                reps,
            });

            setWeightInput('');
            setRepsInput('');
        } catch (err) {
            Alert.alert('Save Failed', String(err));
        } finally {
            setSaving(false);
        }
    };

    const confirmDeleteSet = (set: WorkoutSetWithExercise) => {
        Alert.alert(
            'Delete Set',
            `Remove ${set.exerciseName} (${formatLoggedSetWeight(set)} × ${formatReps(set.reps)})?`,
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
            <ScrollView
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingBottom: contentBottomPadding },
                ]}
                keyboardShouldPersistTaps="handled"
            >
                {/* Header & Overall Rank */}
                <View style={styles.header}>
                    <View>
                        <Text style={styles.appTitle}>HorsePower</Text>
                        <Text style={styles.subtitle}>
                            {profile ? `${profile.bodyweightKg} kg BW` : 'Offline Tracker'}
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.overallBadge,
                            { borderColor: overallRank.effectiveRank.color },
                        ]}
                    >
                        <Text style={styles.overallLabel}>OVERALL</Text>
                        <Text
                            style={[
                                styles.overallRank,
                                { color: overallRank.effectiveRank.color },
                            ]}
                        >
                            {overallRank.isCapped ? '🔒 ' : ''}
                            {overallRank.effectiveRank.name}
                        </Text>
                        <Text style={styles.overallPatterns}>
                            {overallRank.filledSlotsCount}/{overallRank.totalSlotsCount}{' '}
                            patterns
                        </Text>
                    </View>
                </View>

                {overallRank.isCapped && overallRank.nextCapTier && (
                    <View style={styles.capBanner}>
                        <Text style={styles.capBannerText}>
                            🔒{' '}
                            {overallRank.nextCapTier.level < overallRank.uncappedRank.level
                                ? `${overallRank.uncappedRank.name} pace — log ${overallRank.slotsNeededToUnlock} more movement ${overallRank.slotsNeededToUnlock === 1 ? 'pattern' : 'patterns'} to unlock ${overallRank.nextCapTier.name} cap.`
                                : `${overallRank.nextCapTier.name} ready — log ${overallRank.slotsNeededToUnlock} more movement ${overallRank.slotsNeededToUnlock === 1 ? 'pattern' : 'patterns'} to unlock.`}
                        </Text>
                    </View>
                )}

                {/* Exercise Selector */}
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipList}
                >
                    {exercises.map((exercise) => {
                        const isActive = exercise.slug === selectedExercise?.slug;
                        return (
                            <Pressable
                                key={exercise.id}
                                style={[styles.chip, isActive && styles.chipActive]}
                                onPress={() => {
                                    setSelectedSlug(exercise.slug);
                                    setIsAssisted(false);
                                }}
                            >
                                <Text
                                    style={[
                                        styles.chipText,
                                        isActive && styles.chipTextActive,
                                    ]}
                                >
                                    {exercise.name}
                                </Text>
                            </Pressable>
                        );
                    })}
                </ScrollView>

                {/* Active Exercise Rank Card */}
                {selectedExercise && activeRank && (
                    <View style={styles.card}>
                        <View style={styles.rankHeader}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.exerciseTitle}>
                                    {selectedExercise.name}
                                </Text>
                                <Text style={styles.exerciseMeta}>
                                    {selectedExercise.rankSlot
                                        ? RANK_SLOT_LABELS[selectedExercise.rankSlot]
                                        : 'Unranked (PR only)'}{' '}
                                    · {LOAD_TYPE_LABELS[selectedExercise.loadType]}
                                </Text>
                                <Text style={styles.rankStats}>
                                    Best Est. 1RM:{' '}
                                    <Text style={styles.highlightValue}>
                                        {activeRank.estimated1RmKg} kg
                                    </Text>{' '}
                                    ({activeRank.bodyweightRatio}x BW)
                                </Text>
                            </View>

                            {selectedExercise.rankSlot && (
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
                                        Tier {activeRank.tier.level} · {activeRank.tier.name}
                                    </Text>
                                </View>
                            )}
                        </View>

                        {selectedExercise.rankSlot && (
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
                                                ? `Next: ${activeRank.nextTier.name} (+${activeRank.kgToNextTier} kg 1RM)`
                                                : `At ${profile?.bodyweightKg ?? 80} kg BW, log a set to promote`
                                            : 'Max Tier Reached'}
                                    </Text>
                                </View>
                            </>
                        )}
                    </View>
                )}

                {/* Log Set Form */}
                <View style={styles.card}>
                    <View style={styles.sectionHeaderRow}>
                        <Text style={styles.sectionTitle}>LOG SET</Text>

                        {isBodyweightPlus && (
                            <View style={styles.assistToggle}>
                                <Pressable
                                    style={[
                                        styles.assistOption,
                                        !isAssisted && styles.assistOptionActive,
                                    ]}
                                    onPress={() => setIsAssisted(false)}
                                >
                                    <Text
                                        style={[
                                            styles.assistOptionText,
                                            !isAssisted && styles.assistOptionTextActive,
                                        ]}
                                    >
                                        + Added
                                    </Text>
                                </Pressable>

                                <Pressable
                                    style={[
                                        styles.assistOption,
                                        isAssisted && styles.assistOptionActive,
                                    ]}
                                    onPress={() => setIsAssisted(true)}
                                >
                                    <Text
                                        style={[
                                            styles.assistOptionText,
                                            isAssisted && styles.assistOptionTextActive,
                                        ]}
                                    >
                                        - Assisted
                                    </Text>
                                </Pressable>
                            </View>
                        )}
                    </View>

                    <View style={styles.formRow}>
                        <View style={styles.inputCol}>
                            <Text style={styles.fieldLabel}>{weightFieldMeta.label}</Text>
                            <TextInput
                                style={styles.input}
                                value={weightInput}
                                onChangeText={setWeightInput}
                                keyboardType="decimal-pad"
                                placeholder={weightFieldMeta.placeholder}
                                placeholderTextColor="#64748B"
                            />
                        </View>

                        <View style={styles.inputCol}>
                            <Text style={styles.fieldLabel}>Reps</Text>
                            <TextInput
                                style={styles.input}
                                value={repsInput}
                                onChangeText={setRepsInput}
                                keyboardType="number-pad"
                                placeholder="5"
                                placeholderTextColor="#64748B"
                            />
                        </View>
                    </View>

                    {showHighRepHint && (
                        <Text style={styles.helperHint}>
                            Reps above {MAX_EPLEY_RANK_REPS} are capped at{' '}
                            {MAX_EPLEY_RANK_REPS} in Epley 1RM math.
                        </Text>
                    )}

                    <Pressable
                        style={[styles.primaryButton, saving && styles.buttonDisabled]}
                        onPress={handleLogSet}
                        disabled={saving}
                    >
                        <Text style={styles.primaryButtonText}>
                            {saving ? 'Saving...' : 'Log Set'}
                        </Text>
                    </Pressable>

                    {/* Quick Rest Timer Presets */}
                    <View style={styles.restRow}>
                        <Text style={styles.restLabel}>Rest Timer:</Text>
                        <View style={styles.restChips}>
                            {REST_PRESETS.map((seconds) => (
                                <Pressable
                                    key={seconds}
                                    style={styles.restChip}
                                    onPress={() => startTimer(seconds)}
                                >
                                    <Text style={styles.restChipText}>{seconds}s</Text>
                                </Pressable>
                            ))}
                        </View>
                    </View>
                </View>

                {/* Recent Sets */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>RECENT SETS</Text>

                    {recentSets.length === 0 ? (
                        <Text style={styles.emptyText}>
                            No sets logged yet. Enter a lift above to calculate your rank.
                        </Text>
                    ) : (
                        recentSets.slice(0, 8).map((set) => (
                            <View key={set.id} style={styles.setRow}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.setExercise}>
                                        {set.exerciseName}
                                    </Text>
                                    <Text style={styles.setDetails}>
                                        {formatLoggedSetWeight(set)} × {formatReps(set.reps)} ·
                                        Est. 1RM: {set.estimated1RmKg} kg · @ {set.bodyweightKg}{' '}
                                        kg BW
                                    </Text>
                                </View>

                                <Pressable
                                    style={styles.deleteButton}
                                    onPress={() => confirmDeleteSet(set)}
                                    hitSlop={6}
                                >
                                    <Text style={styles.deleteButtonText}>✕</Text>
                                </Pressable>
                            </View>
                        ))
                    )}
                </View>
            </ScrollView>
        </ScreenShell>
    );
}

const styles = StyleSheet.create({
    scrollContent: {
        padding: 16,
        gap: 14,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 2,
    },
    appTitle: {
        color: '#F8FAFC',
        fontSize: 26,
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    subtitle: {
        color: '#94A3B8',
        fontSize: 13,
    },
    overallBadge: {
        borderWidth: 1.5,
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 6,
        alignItems: 'flex-end',
        backgroundColor: '#1E293B',
    },
    overallLabel: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 0.8,
    },
    overallRank: {
        fontSize: 16,
        fontWeight: '800',
    },
    overallPatterns: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '600',
        marginTop: 1,
    },
    capBanner: {
        backgroundColor: '#F59E0B1A',
        borderWidth: 1,
        borderColor: '#F59E0B66',
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 9,
    },
    capBannerText: {
        color: '#FDE68A',
        fontSize: 12,
        fontWeight: '600',
        lineHeight: 17,
    },
    chipList: {
        gap: 8,
        paddingVertical: 2,
    },
    chip: {
        backgroundColor: '#1E293B',
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 14,
        paddingVertical: 8,
    },
    chipActive: {
        backgroundColor: '#67C5AF22',
        borderColor: '#67C5AF',
    },
    chipText: {
        color: '#CBD5E1',
        fontSize: 13,
        fontWeight: '600',
    },
    chipTextActive: {
        color: '#67C5AF',
        fontWeight: '700',
    },
    card: {
        backgroundColor: '#1E293B',
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: '#334155',
        gap: 10,
    },
    sectionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    sectionTitle: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 0.8,
    },
    assistToggle: {
        flexDirection: 'row',
        backgroundColor: '#0F172A',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 2,
    },
    assistOption: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
    },
    assistOptionActive: {
        backgroundColor: '#67C5AF22',
    },
    assistOptionText: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '700',
    },
    assistOptionTextActive: {
        color: '#67C5AF',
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
    formRow: {
        flexDirection: 'row',
        gap: 10,
    },
    inputCol: {
        flex: 1,
        gap: 6,
    },
    fieldLabel: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '600',
    },
    input: {
        backgroundColor: '#0F172A',
        color: '#F8FAFC',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 16,
    },
    helperHint: {
        color: '#94A3B8',
        fontSize: 12,
    },
    primaryButton: {
        backgroundColor: '#67C5AF',
        borderRadius: 10,
        paddingVertical: 12,
        alignItems: 'center',
        marginTop: 2,
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    primaryButtonText: {
        color: '#0F172A',
        fontSize: 15,
        fontWeight: '800',
    },
    restRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 4,
        borderTopWidth: 1,
        borderTopColor: '#334155',
    },
    restLabel: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '700',
    },
    restChips: {
        flexDirection: 'row',
        gap: 6,
    },
    restChip: {
        backgroundColor: '#0F172A',
        borderWidth: 1,
        borderColor: '#334155',
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 5,
    },
    restChipText: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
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