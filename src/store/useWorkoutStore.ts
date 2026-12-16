import { create } from 'zustand';
import { ALL_RANK_SLOTS, RANK_TIERS } from '../data/rankStandards';
import { initDatabase } from '../db/database';
import {
    clearCalendarOverride as clearCalendarOverrideRepo,
    createCustomExercise as createCustomExerciseRepo,
    deleteBodyMetric as deleteBodyMetricRepo,
    deleteWorkoutSet,
    deleteWorkoutTemplate as deleteWorkoutTemplateRepo,
    getAllCalendarOverrides,
    getAllExercises,
    getAllTemplatesWithExercises,
    getAllWorkoutSets,
    getBodyMetrics,
    getRecentSets,
    getUserProfile,
    logBodyweight as logBodyweightRepo,
    logWorkoutSet,
    saveWorkoutTemplate as saveWorkoutTemplateRepo,
    SaveWorkoutTemplateParams,
    setCalendarOverride as setCalendarOverrideRepo,
    SetCalendarOverrideParams,
    setExerciseArchived as setExerciseArchivedRepo,
    updateUserPreferences,
    WorkoutSetWithExercise,
} from '../db/repositories';
import {
    calculateMilestones,
    MilestoneProgress,
} from '../engine/milestoneEngine';
import {
    calculateBestRankForExercise,
    calculateBodyRegionRanks,
    calculateOverallRank,
} from '../engine/rankEngine';
import {
    BodyMetric,
    BodyRegionRankSummary,
    CalendarOverride,
    Exercise,
    ExerciseTag,
    Gender,
    LoadType,
    MuscleGroup,
    OverallRankResult,
    RankResult,
    TargetMuscle,
    TrackingMode,
    UserProfile,
    WeightUnit,
    WorkoutSet,
    WorkoutTemplateWithExercises,
} from '../types';

const EMPTY_OVERALL_RANK: OverallRankResult = {
    effectiveRank: RANK_TIERS[0],
    uncappedRank: RANK_TIERS[0],
    isCapped: false,
    nextCapTier: null,
    nextTier: RANK_TIERS[1],
    progressToNext: 0,
    filledSlotsCount: 0,
    totalSlotsCount: ALL_RANK_SLOTS.length,
    maxAllowedLevel: 1,
    slotsNeededToUnlock: 0,
    slotBreakdown: [],
};

function buildDerivedState(
    profile: UserProfile,
    allExercises: Exercise[],
    allSets: WorkoutSet[],
): {
    exercises: Exercise[];
    setsByExercise: Map<number, WorkoutSet[]>;
    exerciseRanks: Record<string, RankResult>;
    bestDurationByExercise: Record<string, number>;
    overallRank: OverallRankResult;
    bodyRegionRanks: BodyRegionRankSummary[];
    milestones: MilestoneProgress[];
} {
    const exercises = allExercises.filter((ex) => !ex.isArchived);

    const setsByExercise = new Map<number, WorkoutSet[]>();
    for (const set of allSets) {
        const bucket = setsByExercise.get(set.exerciseId);
        if (bucket) {
            bucket.push(set);
        } else {
            setsByExercise.set(set.exerciseId, [set]);
        }
    }

    const exerciseRanks: Record<string, RankResult> = {};
    const bestDurationByExercise: Record<string, number> = {};

    for (const ex of allExercises) {
        const exSets = setsByExercise.get(ex.id) ?? [];

        if (ex.trackingMode === 'duration') {
            let bestSeconds = 0;
            for (const s of exSets) {
                if (s.durationSeconds && s.durationSeconds > bestSeconds) {
                    bestSeconds = s.durationSeconds;
                }
            }
            bestDurationByExercise[ex.slug] = bestSeconds;
        }

        exerciseRanks[ex.slug] = calculateBestRankForExercise(
            ex,
            exSets,
            profile.gender,
            profile.bodyweightKg,
        );
    }

    const overallRank = calculateOverallRank({
        exercises: allExercises,
        sets: allSets,
        gender: profile.gender,
        fallbackBodyweightKg: profile.bodyweightKg,
        precomputedRanks: exerciseRanks,
    });

    const bodyRegionRanks = calculateBodyRegionRanks(allExercises, exerciseRanks);

    const milestones = calculateMilestones({
        exercises: allExercises,
        sets: allSets,
        overallRank,
    });

    return {
        exercises,
        setsByExercise,
        exerciseRanks,
        bestDurationByExercise,
        overallRank,
        bodyRegionRanks,
        milestones,
    };
}

interface LogSetInput {
    exerciseId: number;
    weightKg?: number;
    reps?: number;
    durationSeconds?: number | null;
    notes?: string | null;
}

interface CreateCustomExerciseInput {
    name: string;
    muscleGroup: MuscleGroup;
    loadType: LoadType;
    trackingMode?: TrackingMode;
    tags?: ExerciseTag[];
    targetMuscles?: TargetMuscle[];
}

interface WorkoutStoreState {
    hydrated: boolean;
    loading: boolean;
    error: string | null;
    profile: UserProfile | null;
    exercises: Exercise[];
    allExercises: Exercise[];
    allSets: WorkoutSet[];
    recentSets: WorkoutSetWithExercise[];
    bodyMetrics: BodyMetric[];
    templates: WorkoutTemplateWithExercises[];
    calendarOverrides: CalendarOverride[];
    setsByExercise: Map<number, WorkoutSet[]>;
    exerciseRanks: Record<string, RankResult>;
    bestDurationByExercise: Record<string, number>;
    overallRank: OverallRankResult;
    bodyRegionRanks: BodyRegionRankSummary[];
    milestones: MilestoneProgress[];

    hydrate: () => Promise<void>;
    logBodyweight: (
        weightKg: number,
        recordedAt?: string,
        notes?: string | null,
    ) => Promise<UserProfile>;
    updateBodyweight: (bodyweightKg: number) => Promise<UserProfile>;
    deleteBodyMetric: (id: number) => Promise<UserProfile>;
    updateGender: (gender: Gender) => Promise<UserProfile>;
    updateUnit: (unit: WeightUnit) => Promise<UserProfile>;
    createCustomExercise: (input: CreateCustomExerciseInput) => Promise<Exercise>;
    setExerciseArchived: (id: number, archived: boolean) => Promise<void>;
    logSet: (input: LogSetInput) => Promise<WorkoutSet>;
    deleteSet: (id: number) => Promise<void>;
    saveTemplate: (
        params: SaveWorkoutTemplateParams,
    ) => Promise<WorkoutTemplateWithExercises>;
    deleteTemplate: (id: number) => Promise<void>;
    setCalendarOverride: (params: SetCalendarOverrideParams) => Promise<void>;
    clearCalendarOverride: (dateKey: string) => Promise<void>;
}

export const useWorkoutStore = create<WorkoutStoreState>((set, get) => ({
    hydrated: false,
    loading: false,
    error: null,
    profile: null,
    exercises: [],
    allExercises: [],
    allSets: [],
    recentSets: [],
    bodyMetrics: [],
    templates: [],
    calendarOverrides: [],
    setsByExercise: new Map<number, WorkoutSet[]>(),
    exerciseRanks: {},
    bestDurationByExercise: {},
    overallRank: EMPTY_OVERALL_RANK,
    bodyRegionRanks: [],
    milestones: [],

    hydrate: async () => {
        if (get().loading) return;
        set({ loading: true, error: null });

        try {
            await initDatabase();
            const [
                profile,
                allExercises,
                allSets,
                recentSets,
                bodyMetrics,
                templates,
                calendarOverrides,
            ] = await Promise.all([
                getUserProfile(),
                getAllExercises(true),
                getAllWorkoutSets(),
                getRecentSets(20),
                getBodyMetrics(1000),
                getAllTemplatesWithExercises(),
                getAllCalendarOverrides(),
            ]);

            const derived = buildDerivedState(profile, allExercises, allSets);

            set({
                hydrated: true,
                loading: false,
                error: null,
                profile,
                allExercises,
                allSets,
                recentSets,
                bodyMetrics,
                templates,
                calendarOverrides,
                ...derived,
            });
        } catch (err) {
            set({
                loading: false,
                error: err instanceof Error ? err.message : String(err),
            });
            throw err;
        }
    },

    logBodyweight: async (weightKg, recordedAt, notes = null) => {
        const { profile } = await logBodyweightRepo({
            weightKg,
            recordedAt,
            notes,
        });
        const bodyMetrics = await getBodyMetrics(1000);

        const { allExercises, allSets } = get();
        const derived = buildDerivedState(profile, allExercises, allSets);

        set({ profile, bodyMetrics, ...derived });
        return profile;
    },

    updateBodyweight: async (bodyweightKg: number) => {
        return get().logBodyweight(bodyweightKg);
    },

    deleteBodyMetric: async (id: number) => {
        const profile = await deleteBodyMetricRepo(id);
        const bodyMetrics = await getBodyMetrics(1000);

        const { allExercises, allSets } = get();
        const derived = buildDerivedState(profile, allExercises, allSets);

        set({ profile, bodyMetrics, ...derived });
        return profile;
    },

    updateGender: async (gender: Gender) => {
        const current = get().profile;
        if (!current) {
            throw new Error('User profile is not loaded yet.');
        }
        if (current.gender === gender) {
            return current;
        }

        const updated = await updateUserPreferences({ gender });
        const { allExercises, allSets } = get();
        const derived = buildDerivedState(updated, allExercises, allSets);

        set({ profile: updated, ...derived });
        return updated;
    },

    updateUnit: async (unit: WeightUnit) => {
        const current = get().profile;
        if (!current) {
            throw new Error('User profile is not loaded yet.');
        }
        if (current.unit === unit) {
            return current;
        }

        const updated = await updateUserPreferences({ unit });
        set({ profile: updated });
        return updated;
    },

    createCustomExercise: async (input) => {
        const created = await createCustomExerciseRepo(input);
        const allExercises = await getAllExercises(true);

        const { profile, allSets } = get();
        if (!profile) {
            set({
                allExercises,
                exercises: allExercises.filter((ex) => !ex.isArchived),
            });
            return created;
        }

        const derived = buildDerivedState(profile, allExercises, allSets);
        set({ allExercises, ...derived });
        return created;
    },

    setExerciseArchived: async (id: number, archived: boolean) => {
        await setExerciseArchivedRepo(id, archived);
        const allExercises = await getAllExercises(true);

        const { profile, allSets } = get();
        if (!profile) {
            set({
                allExercises,
                exercises: allExercises.filter((ex) => !ex.isArchived),
            });
            return;
        }

        const derived = buildDerivedState(profile, allExercises, allSets);
        set({ allExercises, ...derived });
    },

    logSet: async ({
                       exerciseId,
                       weightKg = 0,
                       reps = 0,
                       durationSeconds = null,
                       notes = null,
                   }) => {
        const currentProfile = get().profile;
        if (!currentProfile) {
            throw new Error('User profile is not loaded yet.');
        }

        const created = await logWorkoutSet({
            exerciseId,
            weightKg,
            reps,
            durationSeconds,
            bodyweightKg: currentProfile.bodyweightKg,
            notes,
        });

        const [allSets, recentSets] = await Promise.all([
            getAllWorkoutSets(),
            getRecentSets(20),
        ]);

        const { profile, allExercises } = get();
        const activeProfile = profile ?? currentProfile;
        const derived = buildDerivedState(activeProfile, allExercises, allSets);

        set({ allSets, recentSets, ...derived });
        return created;
    },

    deleteSet: async (id: number) => {
        await deleteWorkoutSet(id);

        const [allSets, recentSets] = await Promise.all([
            getAllWorkoutSets(),
            getRecentSets(20),
        ]);

        const { profile, allExercises } = get();
        if (!profile) {
            set({ allSets, recentSets });
            return;
        }

        const derived = buildDerivedState(profile, allExercises, allSets);
        set({ allSets, recentSets, ...derived });
    },

    saveTemplate: async (params) => {
        const saved = await saveWorkoutTemplateRepo(params);
        const templates = await getAllTemplatesWithExercises();
        set({ templates });
        return saved;
    },

    deleteTemplate: async (id: number) => {
        await deleteWorkoutTemplateRepo(id);
        const [templates, calendarOverrides] = await Promise.all([
            getAllTemplatesWithExercises(),
            getAllCalendarOverrides(),
        ]);
        set({ templates, calendarOverrides });
    },

    setCalendarOverride: async (params) => {
        await setCalendarOverrideRepo(params);
        const calendarOverrides = await getAllCalendarOverrides();
        set({ calendarOverrides });
    },

    clearCalendarOverride: async (dateKey: string) => {
        await clearCalendarOverrideRepo(dateKey);
        const calendarOverrides = await getAllCalendarOverrides();
        set({ calendarOverrides });
    },
}));