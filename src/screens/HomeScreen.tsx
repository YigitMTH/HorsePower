import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Keyboard,
    Platform,
    Pressable,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import {
    LOAD_TYPE_LABELS,
    MAX_EPLEY_RANK_REPS,
    RANK_SLOT_LABELS,
} from '../data/rankStandards';
import {
    deleteWorkoutSet,
    getAllExercises,
    getAllWorkoutSets,
    getRecentSets,
    getUserProfile,
    logWorkoutSet,
    updateUserProfile,
    WorkoutSetWithExercise,
} from '../db/repositories';
import {
    calculateBestRankForExercise,
    calculateOverallRank,
} from '../engine/rankEngine';
import {
    Exercise,
    Gender,
    LoadType,
    RankResult,
    UserProfile,
    WorkoutSet,
} from '../types';

function parseDecimal(raw: string): number {
    const normalized = raw.trim().replace(',', '.');
    return Number.parseFloat(normalized);
}

function getWeightInputMeta(loadType: LoadType): {
    label: string;
    placeholder: string;
} {
    switch (loadType) {
        case 'dumbbell_single':
            return { label: 'Weight per hand (kg)', placeholder: '25' };
        case 'bodyweight_plus':
            return { label: 'Added / Assisted (kg)', placeholder: '0 (or -20)' };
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

export function HomeScreen() {
    const [loading, setLoading] = useState(true);
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [exercises, setExercises] = useState<Exercise[]>([]);
    const [allSets, setAllSets] = useState<WorkoutSet[]>([]);
    const [recentSets, setRecentSets] = useState<WorkoutSetWithExercise[]>([]);

    const [selectedSlug, setSelectedSlug] = useState<string>('bench-press');
    const [bodyweightInput, setBodyweightInput] = useState<string>('');
    const [weightInput, setWeightInput] = useState<string>('');
    const [repsInput, setRepsInput] = useState<string>('');
    const [saving, setSaving] = useState(false);

    const loadData = useCallback(async () => {
        const [loadedProfile, loadedExercises, loadedAllSets, loadedRecent] =
            await Promise.all([
                getUserProfile(),
                getAllExercises(),
                getAllWorkoutSets(),
                getRecentSets(15),
            ]);

        setProfile(loadedProfile);
        setBodyweightInput(String(loadedProfile.bodyweightKg));
        setExercises(loadedExercises);
        setAllSets(loadedAllSets);
        setRecentSets(loadedRecent);

        setSelectedSlug((prev) =>
            loadedExercises.length > 0 && !loadedExercises.some((e) => e.slug === prev)
                ? loadedExercises[0].slug
                : prev,
        );
    }, []);

    useEffect(() => {
        loadData()
            .catch((err) => {
                Alert.alert('Database Error', String(err));
            })
            .finally(() => setLoading(false));
    }, [loadData]);

    const selectedExercise = useMemo(
        () => exercises.find((e) => e.slug === selectedSlug) ?? exercises[0] ?? null,
        [exercises, selectedSlug],
    );

    const activeRank = useMemo<RankResult | undefined>(() => {
        if (!profile || !selectedExercise) return undefined;

        return calculateBestRankForExercise(
            selectedExercise,
            allSets,
            profile.gender,
            profile.bodyweightKg,
        );
    }, [selectedExercise, allSets, profile]);

    const overallRank = useMemo(
        () =>
            calculateOverallRank({
                exercises,
                sets: allSets,
                gender: profile?.gender ?? 'male',
                fallbackBodyweightKg: profile?.bodyweightKg ?? 80,
            }),
        [exercises, allSets, profile],
    );

    const weightFieldMeta = selectedExercise
        ? getWeightInputMeta(selectedExercise.loadType)
        : { label: 'Weight (kg)', placeholder: '100' };

    const parsedRepsPreview = Number.parseInt(repsInput.trim(), 10);
    const showHighRepHint =
        Number.isInteger(parsedRepsPreview) &&
        parsedRepsPreview > MAX_EPLEY_RANK_REPS;

    const handleSaveBodyweight = async () => {
        if (!profile) return;
        const parsed = parseDecimal(bodyweightInput);

        if (!Number.isFinite(parsed) || parsed < 25 || parsed > 300) {
            Alert.alert('Invalid Bodyweight', 'Enter a bodyweight between 25 and 300 kg.');
            return;
        }

        Keyboard.dismiss();
        try {
            const updated = await updateUserProfile({
                bodyweightKg: Math.round(parsed * 10) / 10,
                gender: profile.gender,
                unit: profile.unit,
            });
            setProfile(updated);
            setBodyweightInput(String(updated.bodyweightKg));
        } catch (err) {
            Alert.alert('Profile Update Failed', String(err));
        }
    };

    const handleSelectGender = async (gender: Gender) => {
        if (!profile || profile.gender === gender) return;

        try {
            const updated = await updateUserProfile({
                bodyweightKg: profile.bodyweightKg,
                gender,
                unit: profile.unit,
            });
            setProfile(updated);
        } catch (err) {
            Alert.alert('Profile Update Failed', String(err));
        }
    };

    const handleLogSet = async () => {
        if (!selectedExercise || !profile || saving) return;

        const isBodyweightPlus = selectedExercise.loadType === 'bodyweight_plus';
        const weightKg =
            isBodyweightPlus && weightInput.trim() === ''
                ? 0
                : parseDecimal(weightInput);
        const reps = Number.parseInt(repsInput.trim(), 10);

        const isValidWeight = isBodyweightPlus
            ? Number.isFinite(weightKg) &&
            weightKg <= 1500 &&
            profile.bodyweightKg + weightKg > 0
            : Number.isFinite(weightKg) && weightKg > 0 && weightKg <= 1500;

        if (!isValidWeight) {
            Alert.alert(
                'Invalid Weight',
                isBodyweightPlus
                    ? 'Enter added or assisted weight in kg (e.g. 0, 10, or -20; total load must stay above 0 kg).'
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
            await logWorkoutSet({
                exerciseId: selectedExercise.id,
                weightKg,
                reps,
                bodyweightKg: profile.bodyweightKg,
            });

            setWeightInput('');
            setRepsInput('');
            await loadData();
        } catch (err) {
            Alert.alert('Save Failed', String(err));
        } finally {
            setSaving(false);
        }
    };

    const confirmDeleteSet = (set: WorkoutSetWithExercise) => {
        Alert.alert(
            'Delete Set',
            `Remove ${set.exerciseName} (${formatLoggedSetWeight(set)} × ${set.reps} reps)?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await deleteWorkoutSet(set.id);
                            await loadData();
                        } catch (err) {
                            Alert.alert('Delete Failed', String(err));
                        }
                    },
                },
            ],
        );
    };

    if (loading || !profile) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#67C5AF" />
                <Text style={styles.loadingText}>Loading HorsePower...</Text>
            </View>
        );
    }

    return (
        <View style={styles.safeContainer}>
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
            >
                {/* Header & Overall Rank */}
                <View style={styles.header}>
                    <View>
                        <Text style={styles.appTitle}>HorsePower</Text>
                        <Text style={styles.subtitle}>Offline Strength Tracker</Text>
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
                            {overallRank.filledSlotsCount}/{overallRank.totalSlotsCount} patterns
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

                {/* Profile Card */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>PROFILE</Text>

                    <View style={styles.profileRow}>
                        <View style={styles.bwInputGroup}>
                            <Text style={styles.fieldLabel}>Bodyweight (kg)</Text>
                            <View style={styles.bwControl}>
                                <TextInput
                                    style={styles.bwInput}
                                    value={bodyweightInput}
                                    onChangeText={setBodyweightInput}
                                    keyboardType="decimal-pad"
                                    placeholder="80"
                                    placeholderTextColor="#64748B"
                                />
                                <Pressable
                                    style={styles.smallButton}
                                    onPress={handleSaveBodyweight}
                                >
                                    <Text style={styles.smallButtonText}>Save</Text>
                                </Pressable>
                            </View>
                        </View>

                        <View style={styles.genderGroup}>
                            <Text style={styles.fieldLabel}>Standard</Text>
                            <View style={styles.genderRow}>
                                <Pressable
                                    style={[
                                        styles.genderButton,
                                        profile.gender === 'male' && styles.genderButtonMaleActive,
                                    ]}
                                    onPress={() => handleSelectGender('male')}
                                >
                                    <Text
                                        style={[
                                            styles.genderText,
                                            profile.gender === 'male' && styles.genderTextMale,
                                        ]}
                                    >
                                        𐂅 Male
                                    </Text>
                                </Pressable>

                                <Pressable
                                    style={[
                                        styles.genderButton,
                                        profile.gender === 'female' &&
                                        styles.genderButtonFemaleActive,
                                    ]}
                                    onPress={() => handleSelectGender('female')}
                                >
                                    <Text
                                        style={[
                                            styles.genderText,
                                            profile.gender === 'female' && styles.genderTextFemale,
                                        ]}
                                    >
                                        𐂄 Female
                                    </Text>
                                </Pressable>
                            </View>
                        </View>
                    </View>
                </View>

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
                                onPress={() => setSelectedSlug(exercise.slug)}
                            >
                                <Text
                                    style={[styles.chipText, isActive && styles.chipTextActive]}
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
                                            ? `Next: ${activeRank.nextTier.name} (+${activeRank.kgToNextTier} kg 1RM)`
                                            : 'Max Tier Reached'}
                                    </Text>
                                </View>
                            </>
                        )}
                    </View>
                )}

                {/* Log Set Form */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>LOG SET</Text>
                    <View style={styles.formRow}>
                        <View style={styles.inputCol}>
                            <Text style={styles.fieldLabel}>{weightFieldMeta.label}</Text>
                            <TextInput
                                style={styles.input}
                                value={weightInput}
                                onChangeText={setWeightInput}
                                keyboardType={
                                    selectedExercise?.loadType === 'bodyweight_plus'
                                        ? 'numbers-and-punctuation'
                                        : 'decimal-pad'
                                }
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
                </View>

                {/* Recent Sets */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>RECENT SETS</Text>

                    {recentSets.length === 0 ? (
                        <Text style={styles.emptyText}>
                            No sets logged yet. Enter a lift above to calculate your rank.
                        </Text>
                    ) : (
                        recentSets.map((set) => (
                            <View key={set.id} style={styles.setRow}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.setExercise}>{set.exerciseName}</Text>
                                    <Text style={styles.setDetails}>
                                        {formatLoggedSetWeight(set)} × {set.reps} reps · Est. 1RM:{' '}
                                        {set.estimated1RmKg} kg · @ {set.bodyweightKg} kg BW
                                    </Text>
                                </View>

                                <Pressable
                                    style={styles.deleteButton}
                                    onPress={() => confirmDeleteSet(set)}
                                >
                                    <Text style={styles.deleteButtonText}>✕</Text>
                                </Pressable>
                            </View>
                        ))
                    )}
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    safeContainer: {
        flex: 1,
        backgroundColor: '#0F172A',
        paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44,
    },
    center: {
        flex: 1,
        backgroundColor: '#0F172A',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
    },
    loadingText: {
        color: '#94A3B8',
        fontSize: 14,
    },
    scrollContent: {
        padding: 16,
        paddingBottom: 40,
        gap: 14,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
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
        fontSize: 13,
        fontWeight: '700',
        letterSpacing: 0.6,
    },
    profileRow: {
        flexDirection: 'row',
        gap: 12,
        alignItems: 'flex-end',
    },
    bwInputGroup: {
        flex: 1,
        gap: 6,
    },
    bwControl: {
        flexDirection: 'row',
        gap: 6,
    },
    bwInput: {
        flex: 1,
        backgroundColor: '#0F172A',
        color: '#F8FAFC',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 10,
        paddingVertical: 8,
        fontSize: 15,
    },
    smallButton: {
        backgroundColor: '#334155',
        borderRadius: 10,
        paddingHorizontal: 12,
        justifyContent: 'center',
    },
    smallButtonText: {
        color: '#F8FAFC',
        fontWeight: '700',
        fontSize: 13,
    },
    genderGroup: {
        flex: 1.1,
        gap: 6,
    },
    genderRow: {
        flexDirection: 'row',
        gap: 6,
    },
    genderButton: {
        flex: 1,
        backgroundColor: '#0F172A',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        paddingVertical: 9,
        alignItems: 'center',
    },
    genderButtonMaleActive: {
        borderColor: '#60A5FA',
        backgroundColor: '#60A5FA22',
    },
    genderButtonFemaleActive: {
        borderColor: '#F472B6',
        backgroundColor: '#F472B622',
    },
    genderText: {
        color: '#94A3B8',
        fontSize: 13,
        fontWeight: '700',
    },
    genderTextMale: {
        color: '#60A5FA',
    },
    genderTextFemale: {
        color: '#F472B6',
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