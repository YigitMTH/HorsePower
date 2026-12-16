import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import React, { useEffect, useMemo, useState } from 'react';
import {
    Alert,
    Keyboard,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { ActiveExerciseCard } from '../components/ActiveExerciseCard';
import { ExercisePickerModal } from '../components/ExercisePickerModal';
import { LogSetFormCard } from '../components/LogSetFormCard';
import {
    formatLoggedSetWeight,
    formatReps,
    RecentSetsCard,
} from '../components/RecentSetsCard';
import { ScreenShell } from '../components/ScreenShell';
import { calculateEffectiveLoadKg } from '../engine/rankEngine';
import { useRestTimerControls } from '../context/RestTimerContext';
import { WorkoutSetWithExercise } from '../db/repositories';
import { useDockInset } from '../hooks/useDockInset';
import { RootTabParamList } from '../navigation/types';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { Exercise, WeightUnit } from '../types';
import {
    formatDuration,
    formatWeight,
    toCanonicalKg,
} from '../utils/units';

type Props = BottomTabScreenProps<RootTabParamList, 'Log'>;

function parseDecimal(raw: string): number {
    const normalized = raw.trim().replace(',', '.');
    return Number.parseFloat(normalized);
}

export function LogScreen({ route }: Props) {
    const profile = useWorkoutStore((s) => s.profile);
    const exercises = useWorkoutStore((s) => s.exercises);
    const recentSets = useWorkoutStore((s) => s.recentSets);
    const setsByExercise = useWorkoutStore((s) => s.setsByExercise);
    const exerciseRanks = useWorkoutStore((s) => s.exerciseRanks);
    const bestDurationByExercise = useWorkoutStore(
        (s) => s.bestDurationByExercise,
    );
    const overallRank = useWorkoutStore((s) => s.overallRank);
    const logSet = useWorkoutStore((s) => s.logSet);
    const deleteSet = useWorkoutStore((s) => s.deleteSet);

    const { startTimer } = useRestTimerControls();
    const { contentBottomPadding } = useDockInset();

    const unit: WeightUnit = profile?.unit ?? 'kg';

    const [selectedSlug, setSelectedSlug] = useState<string>('bench-press');
    const [pickerVisible, setPickerVisible] = useState<boolean>(false);

    const [weightInput, setWeightInput] = useState<string>('');
    const [repsInput, setRepsInput] = useState<string>('');
    const [isAssisted, setIsAssisted] = useState<boolean>(false);

    const [minutesInput, setMinutesInput] = useState<string>('');
    const [secondsInput, setSecondsInput] = useState<string>('');
    const [addedDurationWeightInput, setAddedDurationWeightInput] =
        useState<string>('');

    const [saving, setSaving] = useState<boolean>(false);

    useEffect(() => {
        const incomingSlug = route.params?.exerciseSlug;
        if (incomingSlug) {
            setSelectedSlug(incomingSlug);
            setIsAssisted(false);
        }
    }, [route.params?.exerciseSlug, route.params?.ts]);

    const selectedExercise = useMemo(
        () =>
            exercises.find((e) => e.slug === selectedSlug) ??
            exercises[0] ??
            null,
        [exercises, selectedSlug],
    );

    const quickExercises = useMemo(() => {
        if (!selectedExercise) return [];
        const picked: Exercise[] = [selectedExercise];
        const seen = new Set<string>([selectedExercise.slug]);

        const bySlug = new Map<string, Exercise>();
        for (const ex of exercises) {
            bySlug.set(ex.slug, ex);
        }

        for (const recent of recentSets) {
            if (picked.length >= 8) break;
            if (!seen.has(recent.exerciseSlug)) {
                const match = bySlug.get(recent.exerciseSlug);
                if (match) {
                    picked.push(match);
                    seen.add(match.slug);
                }
            }
        }

        for (const ex of exercises) {
            if (picked.length >= 8) break;
            if (
                ex.muscleGroup === selectedExercise.muscleGroup &&
                !seen.has(ex.slug)
            ) {
                picked.push(ex);
                seen.add(ex.slug);
            }
        }

        for (const ex of exercises) {
            if (picked.length >= 8) break;
            if (!seen.has(ex.slug)) {
                picked.push(ex);
                seen.add(ex.slug);
            }
        }

        return picked;
    }, [exercises, recentSets, selectedExercise]);

    const activeRank = selectedExercise
        ? exerciseRanks[selectedExercise.slug]
        : undefined;
    const isDurationMode = selectedExercise?.trackingMode === 'duration';
    const isCardioExercise = selectedExercise?.tags.includes('cardio') ?? false;
    const isBodyweightPlus = selectedExercise?.loadType === 'bodyweight_plus';

    const activeExerciseSets = selectedExercise
        ? setsByExercise.get(selectedExercise.id) ?? []
        : [];
    const bestDurationSecs = selectedExercise
        ? bestDurationByExercise[selectedExercise.slug] ?? 0
        : 0;

    const selectExercise = (exercise: Exercise) => {
        setSelectedSlug(exercise.slug);
        setIsAssisted(false);
    };

    const handleLogDurationSet = async () => {
        if (!selectedExercise || !profile || saving) return;

        const mins =
            minutesInput.trim() === ''
                ? 0
                : Number.parseInt(minutesInput.trim(), 10);
        const secs =
            secondsInput.trim() === ''
                ? 0
                : Number.parseInt(secondsInput.trim(), 10);

        if (
            !Number.isInteger(mins) ||
            !Number.isInteger(secs) ||
            mins < 0 ||
            secs < 0
        ) {
            Alert.alert(
                'Invalid Duration',
                'Enter whole numbers for minutes and seconds.',
            );
            return;
        }

        const totalSeconds = mins * 60 + secs;
        if (totalSeconds <= 0 || totalSeconds > 86400) {
            Alert.alert(
                'Invalid Duration',
                'Enter a duration between 1 second and 24 hours.',
            );
            return;
        }

        let addedWeightKg = 0;
        if (!isCardioExercise && addedDurationWeightInput.trim() !== '') {
            const parsedAdded = parseDecimal(addedDurationWeightInput);
            if (!Number.isFinite(parsedAdded) || parsedAdded < 0) {
                Alert.alert(
                    'Invalid Added Weight',
                    `Enter a non-negative weight in ${unit}.`,
                );
                return;
            }
            addedWeightKg = toCanonicalKg(parsedAdded, unit);
            if (addedWeightKg > 500) {
                Alert.alert(
                    'Invalid Added Weight',
                    'Added weight looks too high.',
                );
                return;
            }
        }

        setSaving(true);
        Keyboard.dismiss();

        try {
            await logSet({
                exerciseId: selectedExercise.id,
                weightKg: addedWeightKg,
                reps: 0,
                durationSeconds: totalSeconds,
            });
            setMinutesInput('');
            setSecondsInput('');
            setAddedDurationWeightInput('');
        } catch (err) {
            Alert.alert('Save Failed', String(err));
        } finally {
            setSaving(false);
        }
    };

    const handleLogStrengthSet = async () => {
        if (!selectedExercise || !profile || saving) return;

        const rawDisplayWeight =
            isBodyweightPlus && weightInput.trim() === ''
                ? 0
                : parseDecimal(weightInput);
        const reps = Number.parseInt(repsInput.trim(), 10);

        if (!Number.isFinite(rawDisplayWeight)) {
            Alert.alert('Invalid Weight', `Enter a valid weight in ${unit}.`);
            return;
        }

        const canonicalAbsKg = toCanonicalKg(Math.abs(rawDisplayWeight), unit);
        const signedWeightKg = isBodyweightPlus
            ? isAssisted
                ? -canonicalAbsKg
                : canonicalAbsKg
            : toCanonicalKg(rawDisplayWeight, unit);

        const effectiveLoadKg = isBodyweightPlus
            ? calculateEffectiveLoadKg(
                signedWeightKg,
                selectedExercise.loadType,
                profile.bodyweightKg,
                selectedExercise.slug,
            )
            : 0;

        const isValidWeight = isBodyweightPlus
            ? rawDisplayWeight >= 0 &&
            canonicalAbsKg <= 1500 &&
            effectiveLoadKg > 0
            : rawDisplayWeight > 0 &&
            signedWeightKg > 0 &&
            signedWeightKg <= 1500;

        if (!isValidWeight) {
            Alert.alert(
                'Invalid Weight',
                isBodyweightPlus
                    ? `Enter a non-negative ${unit} value (total load after assistance must stay above 0).`
                    : `Enter a valid weight above 0 ${unit}.`,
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
        const preview =
            set.exerciseTrackingMode === 'duration' ||
            set.durationSeconds !== null
                ? formatDuration(set.durationSeconds ?? 0)
                : `${formatLoggedSetWeight(set, unit)} × ${formatReps(set.reps)}`;

        Alert.alert('Delete Set', `Remove ${set.exerciseName} (${preview})?`, [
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
        ]);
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
                            {profile
                                ? `${formatWeight(profile.bodyweightKg, unit)} BW`
                                : 'Offline Tracker'}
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
                            {overallRank.filledSlotsCount}/
                            {overallRank.totalSlotsCount} patterns
                        </Text>
                    </View>
                </View>

                {overallRank.isCapped && overallRank.nextCapTier && (
                    <View style={styles.capBanner}>
                        <Text style={styles.capBannerText}>
                            🔒{' '}
                            {overallRank.nextCapTier.level <
                            overallRank.uncappedRank.level
                                ? `${overallRank.uncappedRank.name} pace — log ${overallRank.slotsNeededToUnlock} more movement ${overallRank.slotsNeededToUnlock === 1 ? 'pattern' : 'patterns'} to unlock ${overallRank.nextCapTier.name} cap.`
                                : `${overallRank.nextCapTier.name} ready — log ${overallRank.slotsNeededToUnlock} more movement ${overallRank.slotsNeededToUnlock === 1 ? 'pattern' : 'patterns'} to unlock.`}
                        </Text>
                    </View>
                )}

                {/* Exercise Selector Trigger + Quick-Switch Strip */}
                <View style={styles.selectorGroup}>
                    <Pressable
                        style={styles.browseBar}
                        onPress={() => setPickerVisible(true)}
                    >
                        <View style={styles.browseLeft}>
                            <Ionicons name="search" size={17} color="#67C5AF" />
                            <View style={{ flex: 1 }}>
                                <Text style={styles.browseOverline}>
                                    EXERCISE LIBRARY ({exercises.length})
                                </Text>
                                <Text
                                    style={styles.browseSelected}
                                    numberOfLines={1}
                                >
                                    {selectedExercise?.name ?? 'Choose exercise'}
                                </Text>
                            </View>
                        </View>

                        <View style={styles.browsePill}>
                            <Text style={styles.browsePillText}>Browse</Text>
                            <Ionicons
                                name="chevron-down"
                                size={14}
                                color="#67C5AF"
                            />
                        </View>
                    </Pressable>

                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.chipList}
                    >
                        {quickExercises.map((exercise) => {
                            const isActive =
                                exercise.slug === selectedExercise?.slug;
                            return (
                                <Pressable
                                    key={exercise.id}
                                    style={[
                                        styles.chip,
                                        isActive && styles.chipActive,
                                    ]}
                                    onPress={() => selectExercise(exercise)}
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
                </View>

                {selectedExercise && (
                    <ActiveExerciseCard
                        exercise={selectedExercise}
                        activeRank={activeRank}
                        bestDurationSecs={bestDurationSecs}
                        setCount={activeExerciseSets.length}
                        bodyweightKg={profile?.bodyweightKg ?? 80}
                        unit={unit}
                    />
                )}

                <LogSetFormCard
                    isDurationMode={isDurationMode}
                    isCardioExercise={isCardioExercise}
                    isBodyweightPlus={isBodyweightPlus}
                    loadType={selectedExercise?.loadType ?? 'barbell'}
                    unit={unit}
                    weightInput={weightInput}
                    onChangeWeight={setWeightInput}
                    repsInput={repsInput}
                    onChangeReps={setRepsInput}
                    isAssisted={isAssisted}
                    onChangeAssisted={setIsAssisted}
                    minutesInput={minutesInput}
                    onChangeMinutes={setMinutesInput}
                    secondsInput={secondsInput}
                    onChangeSeconds={setSecondsInput}
                    addedDurationWeightInput={addedDurationWeightInput}
                    onChangeAddedDurationWeight={setAddedDurationWeightInput}
                    saving={saving}
                    onSubmitDuration={handleLogDurationSet}
                    onSubmitStrength={handleLogStrengthSet}
                    onStartRestTimer={startTimer}
                />

                <RecentSetsCard
                    recentSets={recentSets}
                    unit={unit}
                    onDeleteSet={confirmDeleteSet}
                />
            </ScrollView>

            <ExercisePickerModal
                visible={pickerVisible}
                exercises={exercises}
                selectedSlug={selectedExercise?.slug ?? ''}
                exerciseRanks={exerciseRanks}
                bestDurationByExercise={bestDurationByExercise}
                unit={unit}
                onSelect={selectExercise}
                onClose={() => setPickerVisible(false)}
            />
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
    selectorGroup: {
        gap: 8,
    },
    browseBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#1E293B',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 12,
        paddingVertical: 10,
        gap: 10,
    },
    browseLeft: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    browseOverline: {
        color: '#64748B',
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 0.7,
    },
    browseSelected: {
        color: '#F8FAFC',
        fontSize: 15,
        fontWeight: '800',
        marginTop: 1,
    },
    browsePill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: '#67C5AF22',
        borderWidth: 1,
        borderColor: '#67C5AF66',
        borderRadius: 9,
        paddingHorizontal: 10,
        paddingVertical: 6,
    },
    browsePillText: {
        color: '#67C5AF',
        fontSize: 12,
        fontWeight: '800',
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
        paddingHorizontal: 13,
        paddingVertical: 7,
    },
    chipActive: {
        backgroundColor: '#67C5AF22',
        borderColor: '#67C5AF',
    },
    chipText: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '600',
    },
    chipTextActive: {
        color: '#67C5AF',
        fontWeight: '700',
    },
});