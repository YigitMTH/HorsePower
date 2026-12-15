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
    TextInput,
    View,
} from 'react-native';
import { ExercisePickerModal } from '../components/ExercisePickerModal';
import { ScreenShell } from '../components/ScreenShell';
import { useRestTimerControls } from '../context/RestTimerContext';
import {
    LOAD_TYPE_LABELS,
    MAX_EPLEY_RANK_REPS,
    MUSCLE_GROUP_LABELS,
    RANK_SLOT_LABELS,
} from '../data/rankStandards';
import { hasDurationStandard } from '../data/exerciseAnatomy';
import { WorkoutSetWithExercise } from '../db/repositories';
import { useDockInset } from '../hooks/useDockInset';
import { RootTabParamList } from '../navigation/types';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { Exercise, LoadType, WeightUnit } from '../types';
import {
    formatDuration,
    formatWeight,
    toCanonicalKg,
    toDisplayWeight,
} from '../utils/units';

const REST_PRESETS = [60, 90, 120, 180];
const DURATION_QUICK_PRESETS = [
    { label: '30s', mins: 0, secs: 30 },
    { label: '60s', mins: 1, secs: 0 },
    { label: '90s', mins: 1, secs: 30 },
    { label: '5m', mins: 5, secs: 0 },
    { label: '15m', mins: 15, secs: 0 },
    { label: '30m', mins: 30, secs: 0 },
];

type Props = BottomTabScreenProps<RootTabParamList, 'Log'>;

function parseDecimal(raw: string): number {
    const normalized = raw.trim().replace(',', '.');
    return Number.parseFloat(normalized);
}

function getWeightInputMeta(
    loadType: LoadType,
    isAssisted: boolean,
    unit: WeightUnit,
): { label: string; placeholder: string } {
    switch (loadType) {
        case 'dumbbell_single':
            return {
                label: `Weight per hand (${unit})`,
                placeholder: unit === 'lb' ? '55' : '25',
            };
        case 'bodyweight_plus':
            return isAssisted
                ? {
                    label: `Assisted Weight (${unit})`,
                    placeholder: unit === 'lb' ? '45' : '20',
                }
                : { label: `Added Weight (${unit})`, placeholder: '0' };
        case 'barbell':
        case 'machine':
        default:
            return {
                label: `Weight (${unit})`,
                placeholder: unit === 'lb' ? '225' : '100',
            };
    }
}

function formatLoggedSetWeight(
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

function formatReps(reps: number): string {
    return reps === 1 ? '1 rep' : `${reps} reps`;
}

function formatRecentSetSummary(
    set: WorkoutSetWithExercise,
    unit: WeightUnit,
): string {
    if (set.exerciseTrackingMode === 'duration' || set.durationSeconds !== null) {
        const durText = formatDuration(set.durationSeconds ?? 0);
        const addedText =
            set.weightKg > 0 ? ` · +${formatWeight(set.weightKg, unit)}` : '';
        return `${durText}${addedText} · Timed`;
    }

    return `${formatLoggedSetWeight(set, unit)} × ${formatReps(set.reps)} · Est. 1RM: ${formatWeight(set.estimated1RmKg, unit)} · @ ${formatWeight(set.bodyweightKg, unit)} BW`;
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

    // Weight × Reps form state
    const [weightInput, setWeightInput] = useState<string>('');
    const [repsInput, setRepsInput] = useState<string>('');
    const [isAssisted, setIsAssisted] = useState<boolean>(false);

    // Duration form state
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

    // Compact quick-switch strip: active exercise pinned first, then recent & same-region lifts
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
    const isCardioExercise =
        selectedExercise?.tags.includes('cardio') ?? false;
    const isBodyweightPlus = selectedExercise?.loadType === 'bodyweight_plus';

    const activeExerciseSets = selectedExercise
        ? setsByExercise.get(selectedExercise.id) ?? []
        : [];
    const bestDurationSecs = selectedExercise
        ? bestDurationByExercise[selectedExercise.slug] ?? 0
        : 0;

    const weightFieldMeta = selectedExercise
        ? getWeightInputMeta(selectedExercise.loadType, isAssisted, unit)
        : { label: `Weight (${unit})`, placeholder: '100' };

    const parsedRepsPreview = Number.parseInt(repsInput.trim(), 10);
    const showHighRepHint =
        !isDurationMode &&
        Number.isInteger(parsedRepsPreview) &&
        parsedRepsPreview > MAX_EPLEY_RANK_REPS;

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

        const isValidWeight = isBodyweightPlus
            ? rawDisplayWeight >= 0 &&
            canonicalAbsKg <= 1500 &&
            profile.bodyweightKg + signedWeightKg > 0
            : rawDisplayWeight > 0 && signedWeightKg <= 1500;

        if (!isValidWeight) {
            Alert.alert(
                'Invalid Weight',
                isBodyweightPlus
                    ? `Enter a non-negative ${unit} value (total load after assistance must stay above 0).`
                    : `Enter a valid weight in ${unit}.`,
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

                {/* Exercise Selector Trigger + Compact Quick-Switch Strip */}
                <View style={styles.selectorGroup}>
                    <Pressable
                        style={styles.browseBar}
                        onPress={() => setPickerVisible(true)}
                    >
                        <View style={styles.browseLeft}>
                            <Ionicons
                                name="search"
                                size={17}
                                color="#67C5AF"
                            />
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

                {/* Active Exercise Card (Strength Rank vs. Duration PR) */}
                {selectedExercise && isDurationMode ? (
                    <View style={styles.card}>
                        <View style={styles.rankHeader}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.exerciseTitle}>
                                    {selectedExercise.name}
                                </Text>
                                <Text style={styles.exerciseMeta}>
                                    {
                                        MUSCLE_GROUP_LABELS[
                                            selectedExercise.muscleGroup
                                            ]
                                    }{' '}
                                    ·{' '}
                                    {hasDurationStandard(selectedExercise.slug)
                                        ? 'Isometric Hold (Body Map Ranked)'
                                        : 'Timed Conditioning (Unranked)'}
                                </Text>
                                <Text style={styles.rankStats}>
                                    Best Duration:{' '}
                                    <Text style={styles.highlightValue}>
                                        {bestDurationSecs > 0
                                            ? formatDuration(bestDurationSecs)
                                            : '—'}
                                    </Text>{' '}
                                    · {activeExerciseSets.length}{' '}
                                    {activeExerciseSets.length === 1
                                        ? 'entry'
                                        : 'entries'}
                                </Text>
                            </View>

                            {hasDurationStandard(selectedExercise.slug) &&
                            activeRank ? (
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

                        {hasDurationStandard(selectedExercise.slug) &&
                            activeRank && (
                                <>
                                    <View style={styles.progressTrack}>
                                        <View
                                            style={[
                                                styles.progressFill,
                                                {
                                                    width: `${Math.round(activeRank.progressToNext * 100)}%`,
                                                    backgroundColor:
                                                    activeRank.tier.color,
                                                },
                                            ]}
                                        />
                                    </View>

                                    <View style={styles.progressFooter}>
                                        <Text style={styles.progressText}>
                                            {Math.round(
                                                activeRank.progressToNext * 100,
                                            )}
                                            %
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
                ) : (
                    selectedExercise &&
                    activeRank && (
                        <View style={styles.card}>
                            <View style={styles.rankHeader}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.exerciseTitle}>
                                        {selectedExercise.name}
                                    </Text>
                                    <Text style={styles.exerciseMeta}>
                                        {selectedExercise.rankSlot
                                            ? RANK_SLOT_LABELS[
                                                selectedExercise.rankSlot
                                                ]
                                            : `${MUSCLE_GROUP_LABELS[selectedExercise.muscleGroup]} · Unranked (PR only)`}{' '}
                                        ·{' '}
                                        {
                                            LOAD_TYPE_LABELS[
                                                selectedExercise.loadType
                                                ]
                                        }
                                    </Text>
                                    <Text style={styles.rankStats}>
                                        Best Est. 1RM:{' '}
                                        <Text style={styles.highlightValue}>
                                            {formatWeight(
                                                activeRank.estimated1RmKg,
                                                unit,
                                            )}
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
                                                borderColor:
                                                activeRank.tier.color,
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.tierPillText,
                                                {
                                                    color: activeRank.tier
                                                        .color,
                                                },
                                            ]}
                                        >
                                            Tier {activeRank.tier.level} ·{' '}
                                            {activeRank.tier.name}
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
                                                    backgroundColor:
                                                    activeRank.tier.color,
                                                },
                                            ]}
                                        />
                                    </View>

                                    <View style={styles.progressFooter}>
                                        <Text style={styles.progressText}>
                                            {Math.round(
                                                activeRank.progressToNext * 100,
                                            )}
                                            %
                                        </Text>
                                        <Text style={styles.progressText}>
                                            {activeRank.nextTier
                                                ? activeRank.kgToNextTier > 0
                                                    ? `Next: ${activeRank.nextTier.name} (+${formatWeight(activeRank.kgToNextTier, unit)} 1RM)`
                                                    : `At ${formatWeight(profile?.bodyweightKg ?? 80, unit)} BW, log a set to promote`
                                                : 'Max Tier Reached'}
                                        </Text>
                                    </View>
                                </>
                            )}
                        </View>
                    )
                )}

                {/* Log Set Form (Duration vs. Weight × Reps) */}
                <View style={styles.card}>
                    <View style={styles.sectionHeaderRow}>
                        <Text style={styles.sectionTitle}>
                            {isDurationMode ? 'LOG DURATION' : 'LOG SET'}
                        </Text>

                        {!isDurationMode && isBodyweightPlus && (
                            <View style={styles.assistToggle}>
                                <Pressable
                                    style={[
                                        styles.assistOption,
                                        !isAssisted &&
                                        styles.assistOptionActive,
                                    ]}
                                    onPress={() => setIsAssisted(false)}
                                >
                                    <Text
                                        style={[
                                            styles.assistOptionText,
                                            !isAssisted &&
                                            styles.assistOptionTextActive,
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
                                            isAssisted &&
                                            styles.assistOptionTextActive,
                                        ]}
                                    >
                                        - Assisted
                                    </Text>
                                </Pressable>
                            </View>
                        )}
                    </View>

                    {isDurationMode ? (
                        <>
                            <View style={styles.formRow}>
                                <View style={styles.inputCol}>
                                    <Text style={styles.fieldLabel}>
                                        Minutes
                                    </Text>
                                    <TextInput
                                        style={styles.input}
                                        value={minutesInput}
                                        onChangeText={setMinutesInput}
                                        keyboardType="number-pad"
                                        placeholder="1"
                                        placeholderTextColor="#64748B"
                                    />
                                </View>

                                <View style={styles.inputCol}>
                                    <Text style={styles.fieldLabel}>
                                        Seconds
                                    </Text>
                                    <TextInput
                                        style={styles.input}
                                        value={secondsInput}
                                        onChangeText={setSecondsInput}
                                        keyboardType="number-pad"
                                        placeholder="30"
                                        placeholderTextColor="#64748B"
                                    />
                                </View>
                            </View>

                            {!isCardioExercise && (
                                <View style={styles.inputCol}>
                                    <Text style={styles.fieldLabel}>
                                        Added Weight ({unit}, optional)
                                    </Text>
                                    <TextInput
                                        style={styles.input}
                                        value={addedDurationWeightInput}
                                        onChangeText={
                                            setAddedDurationWeightInput
                                        }
                                        keyboardType="decimal-pad"
                                        placeholder="0"
                                        placeholderTextColor="#64748B"
                                    />
                                </View>
                            )}

                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.durationPresets}
                            >
                                {DURATION_QUICK_PRESETS.map((preset) => (
                                    <Pressable
                                        key={preset.label}
                                        style={styles.restChip}
                                        onPress={() => {
                                            setMinutesInput(
                                                preset.mins > 0
                                                    ? String(preset.mins)
                                                    : '',
                                            );
                                            setSecondsInput(
                                                preset.secs > 0
                                                    ? String(preset.secs)
                                                    : '0',
                                            );
                                        }}
                                    >
                                        <Text style={styles.restChipText}>
                                            {preset.label}
                                        </Text>
                                    </Pressable>
                                ))}
                            </ScrollView>

                            <Pressable
                                style={[
                                    styles.primaryButton,
                                    saving && styles.buttonDisabled,
                                ]}
                                onPress={handleLogDurationSet}
                                disabled={saving}
                            >
                                <Text style={styles.primaryButtonText}>
                                    {saving ? 'Saving...' : 'Log Duration'}
                                </Text>
                            </Pressable>
                        </>
                    ) : (
                        <>
                            <View style={styles.formRow}>
                                <View style={styles.inputCol}>
                                    <Text style={styles.fieldLabel}>
                                        {weightFieldMeta.label}
                                    </Text>
                                    <TextInput
                                        style={styles.input}
                                        value={weightInput}
                                        onChangeText={setWeightInput}
                                        keyboardType="decimal-pad"
                                        placeholder={
                                            weightFieldMeta.placeholder
                                        }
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
                                    Reps above {MAX_EPLEY_RANK_REPS} are capped
                                    at {MAX_EPLEY_RANK_REPS} in Epley 1RM math.
                                </Text>
                            )}

                            <Pressable
                                style={[
                                    styles.primaryButton,
                                    saving && styles.buttonDisabled,
                                ]}
                                onPress={handleLogStrengthSet}
                                disabled={saving}
                            >
                                <Text style={styles.primaryButtonText}>
                                    {saving ? 'Saving...' : 'Log Set'}
                                </Text>
                            </Pressable>
                        </>
                    )}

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
                                    <Text style={styles.restChipText}>
                                        {seconds}s
                                    </Text>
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
                            No sets logged yet. Enter a lift above to calculate
                            your rank.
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
                                    onPress={() => confirmDeleteSet(set)}
                                    hitSlop={6}
                                >
                                    <Text style={styles.deleteButtonText}>
                                        ✕
                                    </Text>
                                </Pressable>
                            </View>
                        ))
                    )}
                </View>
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
    durationPresets: {
        gap: 6,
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