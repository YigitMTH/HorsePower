import { create } from 'zustand';
import { ALL_RANK_SLOTS, RANK_TIERS } from '../data/rankStandards';
import { initDatabase } from '../db/database';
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
    OverallRankResult,
    RankResult,
    UserProfile,
    WorkoutSet,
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
    exercises: Exercise[],
    allSets: WorkoutSet[],
): {
    setsByExercise: Map<number, WorkoutSet[]>;
    exerciseRanks: Record<string, RankResult>;
    overallRank: OverallRankResult;
} {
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
    for (const ex of exercises) {
        const exSets = setsByExercise.get(ex.id) ?? [];
        exerciseRanks[ex.slug] = calculateBestRankForExercise(
            ex,
            exSets,
            profile.gender,
            profile.bodyweightKg,
        );
    }

    const overallRank = calculateOverallRank({
        exercises,
        sets: allSets,
        gender: profile.gender,
        fallbackBodyweightKg: profile.bodyweightKg,
    });

    return { setsByExercise, exerciseRanks, overallRank };
}

interface LogSetInput {
    exerciseId: number;
    weightKg: number;
    reps: number;
    notes?: string | null;
}

interface WorkoutStoreState {
    hydrated: boolean;
    loading: boolean;
    error: string | null;
    profile: UserProfile | null;
    exercises: Exercise[];
    allSets: WorkoutSet[];
    recentSets: WorkoutSetWithExercise[];
    setsByExercise: Map<number, WorkoutSet[]>;
    exerciseRanks: Record<string, RankResult>;
    overallRank: OverallRankResult;

    hydrate: () => Promise<void>;
    updateBodyweight: (bodyweightKg: number) => Promise<UserProfile>;
    updateGender: (gender: Gender) => Promise<UserProfile>;
    logSet: (input: LogSetInput) => Promise<WorkoutSet>;
    deleteSet: (id: number) => Promise<void>;
}

export const useWorkoutStore = create<WorkoutStoreState>((set, get) => ({
    hydrated: false,
    loading: false,
    error: null,
    profile: null,
    exercises: [],
    allSets: [],
    recentSets: [],
    setsByExercise: new Map<number, WorkoutSet[]>(),
    exerciseRanks: {},
    overallRank: EMPTY_OVERALL_RANK,

    hydrate: async () => {
        if (get().loading) return;
        set({ loading: true, error: null });

        try {
            await initDatabase();
            const [profile, exercises, allSets, recentSets] = await Promise.all([
                getUserProfile(),
                getAllExercises(),
                getAllWorkoutSets(),
                getRecentSets(20),
            ]);

            const derived = buildDerivedState(profile, exercises, allSets);

            set({
                hydrated: true,
                loading: false,
                error: null,
                profile,
                exercises,
                allSets,
                recentSets,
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

    updateBodyweight: async (bodyweightKg: number) => {
        const current = get().profile;
        if (!current) {
            throw new Error('User profile is not loaded yet.');
        }

        const roundedKg = Math.round(bodyweightKg * 10) / 10;
        const updated = await updateUserProfile({
            bodyweightKg: roundedKg,
            gender: current.gender,
            unit: current.unit,
        });

        const { exercises, allSets } = get();
        const derived = buildDerivedState(updated, exercises, allSets);

        set({ profile: updated, ...derived });
        return updated;
    },

    updateGender: async (gender: Gender) => {
        const current = get().profile;
        if (!current) {
            throw new Error('User profile is not loaded yet.');
        }
        if (current.gender === gender) {
            return current;
        }

        const updated = await updateUserProfile({
            bodyweightKg: current.bodyweightKg,
            gender,
            unit: current.unit,
        });

        const { exercises, allSets } = get();
        const derived = buildDerivedState(updated, exercises, allSets);

        set({ profile: updated, ...derived });
        return updated;
    },

    logSet: async ({ exerciseId, weightKg, reps, notes = null }) => {
        const currentProfile = get().profile;
        if (!currentProfile) {
            throw new Error('User profile is not loaded yet.');
        }

        const created = await logWorkoutSet({
            exerciseId,
            weightKg,
            reps,
            bodyweightKg: currentProfile.bodyweightKg,
            notes,
        });

        const [allSets, recentSets] = await Promise.all([
            getAllWorkoutSets(),
            getRecentSets(20),
        ]);

        const { profile, exercises } = get();
        const activeProfile = profile ?? currentProfile;
        const derived = buildDerivedState(activeProfile, exercises, allSets);

        set({ allSets, recentSets, ...derived });
        return created;
    },

    deleteSet: async (id: number) => {
        await deleteWorkoutSet(id);

        const [allSets, recentSets] = await Promise.all([
            getAllWorkoutSets(),
            getRecentSets(20),
        ]);

        const { profile, exercises } = get();
        if (!profile) {
            set({ allSets, recentSets });
            return;
        }

        const derived = buildDerivedState(profile, exercises, allSets);
        set({ allSets, recentSets, ...derived });
    },
}));