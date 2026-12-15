import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import React, { useMemo, useState } from 'react';
import {
    Alert,
    FlatList,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { MonthlyCalendar } from '../components/MonthlyCalendar';
import { ScreenShell } from '../components/ScreenShell';
import { TemplateEditorModal } from '../components/TemplateEditorModal';
import { useRestTimerControls } from '../context/RestTimerContext';
import {
    ALL_EXERCISE_TAGS,
    ALL_MUSCLE_GROUPS,
    EXERCISE_TAG_LABELS,
    MUSCLE_GROUP_LABELS,
} from '../data/rankStandards';
import { SaveWorkoutTemplateParams } from '../db/repositories';
import {
    buildCalendarLookupMaps,
    buildMonthGrid,
    calculateCalendarStreaks,
    CalendarDayStatus,
    parseCalendarDateKey,
    ResolvedCalendarDay,
    toCalendarDateKey,
} from '../engine/calendarEngine';
import { calculateSet1RM } from '../engine/rankEngine';
import { useDockInset } from '../hooks/useDockInset';
import { RootTabParamList } from '../navigation/types';
import { useWorkoutStore } from '../store/useWorkoutStore';
import {
    Exercise,
    ExerciseTag,
    LoadType,
    MuscleGroup,
    WeightUnit,
    WorkoutSet,
    WorkoutTemplateWithExercises,
} from '../types';
import {
    formatDuration,
    formatWeight,
    toDisplayWeight,
} from '../utils/units';

type HistoryMode = 'calendar' | 'templates';
type LogScope = 'month' | 'all';
type Props = BottomTabScreenProps<RootTabParamList, 'History'>;

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const STATUS_BADGE_META: Record<
    CalendarDayStatus,
    { label: string; color: string }
> = {
    completed: { label: 'COMPLETED', color: '#67C5AF' },
    planned: { label: 'PLANNED', color: '#60A5FA' },
    rest: { label: 'REST DAY', color: '#A78BFA' },
    missed: { label: 'MISSED', color: '#F43F5E' },
    cancelled: { label: 'CANCELLED', color: '#94A3B8' },
    empty: { label: 'OPEN DAY', color: '#64748B' },
};

function getTodayDayOfWeek(): number {
    return (new Date().getDay() + 6) % 7;
}

function formatWeightByLoadType(
    weightKg: number,
    loadType: LoadType,
    unit: WeightUnit,
): string {
    if (loadType === 'bodyweight_plus') {
        if (weightKg > 0) return `BW + ${formatWeight(weightKg, unit)}`;
        if (weightKg < 0)
            return `BW - ${formatWeight(Math.abs(weightKg), unit)}`;
        return 'BW';
    }
    if (loadType === 'dumbbell_single') {
        return `${toDisplayWeight(weightKg, unit)} ${unit}/hand`;
    }
    return formatWeight(weightKg, unit);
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

function formatFullDateLabel(dateKey: string): string {
    const date = parseCalendarDateKey(dateKey);
    return date.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

export function HistoryScreen({ navigation }: Props) {
    const now = new Date();
    const todayKey = toCalendarDateKey(now);
    const todayDow = getTodayDayOfWeek();

    const [mode, setMode] = useState<HistoryMode>('calendar');
    const [viewYear, setViewYear] = useState<number>(now.getFullYear());
    const [viewMonth, setViewMonth] = useState<number>(now.getMonth());
    const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
    const [swappingDay, setSwappingDay] = useState<boolean>(false);

    // Logbook filter state
    const [logScope, setLogScope] = useState<LogScope>('month');
    const [showFilters, setShowFilters] = useState<boolean>(false);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'all'>(
        'all',
    );
    const [selectedTags, setSelectedTags] = useState<ExerciseTag[]>([]);

    // Template editor modal state
    const [editorVisible, setEditorVisible] = useState(false);
    const [editingTemplate, setEditingTemplate] =
        useState<WorkoutTemplateWithExercises | null>(null);
    const [seedingStarter, setSeedingStarter] = useState(false);

    const profile = useWorkoutStore((s) => s.profile);
    const allSets = useWorkoutStore((s) => s.allSets);
    const exercises = useWorkoutStore((s) => s.exercises);
    const allExercises = useWorkoutStore((s) => s.allExercises);
    const templates = useWorkoutStore((s) => s.templates);
    const calendarOverrides = useWorkoutStore((s) => s.calendarOverrides);
    const deleteSet = useWorkoutStore((s) => s.deleteSet);
    const saveTemplate = useWorkoutStore((s) => s.saveTemplate);
    const deleteTemplate = useWorkoutStore((s) => s.deleteTemplate);
    const setCalendarOverride = useWorkoutStore((s) => s.setCalendarOverride);
    const clearCalendarOverride = useWorkoutStore(
        (s) => s.clearCalendarOverride,
    );

    const { startTimer } = useRestTimerControls();
    const { contentBottomPadding } = useDockInset();

    const unit: WeightUnit = profile?.unit ?? 'kg';
    const isCurrentMonth =
        viewYear === now.getFullYear() && viewMonth === now.getMonth();

    const exerciseById = useMemo(() => {
        const map = new Map<number, Exercise>();
        for (const ex of allExercises) {
            map.set(ex.id, ex);
        }
        return map;
    }, [allExercises]);

    const workoutTemplatesOnly = useMemo(
        () => templates.filter((t) => !t.isRestDay),
        [templates],
    );

    const calendarMaps = useMemo(
        () => buildCalendarLookupMaps(allSets, templates, calendarOverrides),
        [allSets, templates, calendarOverrides],
    );

    const monthCells = useMemo(
        () => buildMonthGrid(viewYear, viewMonth, todayKey, calendarMaps),
        [viewYear, viewMonth, todayKey, calendarMaps],
    );

    const streakStats = useMemo(
        () =>
            calculateCalendarStreaks(
                viewYear,
                viewMonth,
                todayKey,
                calendarMaps,
                monthCells,
            ),
        [viewYear, viewMonth, todayKey, calendarMaps, monthCells],
    );

    const selectedDay: ResolvedCalendarDay | null = useMemo(() => {
        if (!selectedDateKey) return null;
        return monthCells.find((c) => c.dateKey === selectedDateKey) ?? null;
    }, [monthCells, selectedDateKey]);

    const viewedMonthPrefix = useMemo(() => {
        const m = String(viewMonth + 1).padStart(2, '0');
        return `${viewYear}-${m}-`;
    }, [viewYear, viewMonth]);

    const activeFilterCount =
        (searchQuery.trim().length > 0 ? 1 : 0) +
        (selectedMuscle !== 'all' ? 1 : 0) +
        selectedTags.length;

    const filteredSets = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();

        return allSets.filter((set) => {
            const setDateKey = toCalendarDateKey(set.performedAt);

            if (selectedDateKey) {
                if (setDateKey !== selectedDateKey) return false;
            } else if (logScope === 'month') {
                if (!setDateKey.startsWith(viewedMonthPrefix)) return false;
            }

            const ex = exerciseById.get(set.exerciseId);

            if (selectedMuscle !== 'all') {
                if (!ex || ex.muscleGroup !== selectedMuscle) return false;
            }

            if (selectedTags.length > 0) {
                if (!ex) return false;
                for (const tag of selectedTags) {
                    if (!ex.tags.includes(tag)) return false;
                }
            }

            if (q.length > 0) {
                const nameMatch =
                    ex?.name.toLowerCase().includes(q) ?? false;
                const muscleMatch = ex
                    ? MUSCLE_GROUP_LABELS[ex.muscleGroup]
                        .toLowerCase()
                        .includes(q)
                    : false;
                const tagMatch =
                    ex?.tags.some((t) =>
                        EXERCISE_TAG_LABELS[t].toLowerCase().includes(q),
                    ) ?? false;
                if (!nameMatch && !muscleMatch && !tagMatch) return false;
            }

            return true;
        });
    }, [
        allSets,
        selectedDateKey,
        logScope,
        viewedMonthPrefix,
        exerciseById,
        selectedMuscle,
        selectedTags,
        searchQuery,
    ]);

    const handlePrevMonth = () => {
        setSelectedDateKey(null);
        setSwappingDay(false);
        if (viewMonth === 0) {
            setViewYear((y) => y - 1);
            setViewMonth(11);
        } else {
            setViewMonth((m) => m - 1);
        }
    };

    const handleNextMonth = () => {
        setSelectedDateKey(null);
        setSwappingDay(false);
        if (viewMonth === 11) {
            setViewYear((y) => y + 1);
            setViewMonth(0);
        } else {
            setViewMonth((m) => m + 1);
        }
    };

    const handleJumpToday = () => {
        setViewYear(now.getFullYear());
        setViewMonth(now.getMonth());
        setSelectedDateKey(todayKey);
        setSwappingDay(false);
    };

    const handleSelectDay = (day: ResolvedCalendarDay) => {
        setSwappingDay(false);
        if (!day.inCurrentMonth) {
            const parsed = parseCalendarDateKey(day.dateKey);
            setViewYear(parsed.getFullYear());
            setViewMonth(parsed.getMonth());
            setSelectedDateKey(day.dateKey);
            return;
        }
        setSelectedDateKey((prev) =>
            prev === day.dateKey ? null : day.dateKey,
        );
    };

    const toggleTag = (tag: ExerciseTag) => {
        setSelectedTags((prev) =>
            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
        );
    };

    const clearLogFilters = () => {
        setSearchQuery('');
        setSelectedMuscle('all');
        setSelectedTags([]);
    };

    const jumpToExercise = (slug?: string) => {
        navigation.navigate('Log', {
            exerciseSlug: slug,
            ts: Date.now(),
        });
    };

    const handleOverrideDay = async (
        dateKey: string,
        overrideType: 'template' | 'rest' | 'cancelled',
        templateId: number | null = null,
    ) => {
        try {
            await setCalendarOverride({ dateKey, overrideType, templateId });
            setSwappingDay(false);
        } catch (err) {
            Alert.alert('Update Failed', String(err));
        }
    };

    const handleResetOverride = async (dateKey: string) => {
        try {
            await clearCalendarOverride(dateKey);
            setSwappingDay(false);
        } catch (err) {
            Alert.alert('Reset Failed', String(err));
        }
    };

    const confirmDeleteSet = (
        set: WorkoutSet,
        exerciseName: string,
        loadType: LoadType,
        isDuration: boolean,
    ) => {
        const preview = isDuration
            ? formatDuration(set.durationSeconds ?? 0)
            : `${formatWeightByLoadType(set.weightKg, loadType, unit)} × ${formatReps(set.reps)}`;

        Alert.alert('Delete Set', `Remove ${exerciseName} (${preview})?`, [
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

    const confirmDeleteTemplate = (tpl: WorkoutTemplateWithExercises) => {
        Alert.alert(
            'Delete Template',
            `Remove "${tpl.name}" from your weekly plan?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await deleteTemplate(tpl.id);
                        } catch (err) {
                            Alert.alert('Delete Failed', String(err));
                        }
                    },
                },
            ],
        );
    };

    const handleSaveTemplate = async (params: SaveWorkoutTemplateParams) => {
        await saveTemplate(params);
    };

    const handleSeedStarterSplit = async () => {
        if (seedingStarter) return;

        const idBySlug = new Map<string, number>();
        for (const ex of exercises) {
            idBySlug.set(ex.slug, ex.id);
        }

        const buildItems = (
            items: { slug: string; sets: number; reps: string; rest: number }[],
        ) =>
            items
                .map((i) => {
                    const exerciseId = idBySlug.get(i.slug);
                    if (!exerciseId) return null;
                    return {
                        exerciseId,
                        targetSets: i.sets,
                        targetReps: i.reps,
                        restSeconds: i.rest,
                    };
                })
                .filter(
                    (
                        x,
                    ): x is {
                        exerciseId: number;
                        targetSets: number;
                        targetReps: string;
                        restSeconds: number;
                    } => x !== null,
                );

        setSeedingStarter(true);
        try {
            await saveTemplate({
                name: 'Push Day',
                dayOfWeek: 0,
                isRestDay: false,
                exercises: buildItems([
                    { slug: 'bench-press', sets: 4, reps: '5-8', rest: 150 },
                    { slug: 'overhead-press', sets: 3, reps: '6-10', rest: 120 },
                    {
                        slug: 'incline-db-press',
                        sets: 3,
                        reps: '8-12',
                        rest: 90,
                    },
                    { slug: 'lateral-raise', sets: 3, reps: '12-15', rest: 60 },
                    {
                        slug: 'tricep-pushdown',
                        sets: 3,
                        reps: '10-12',
                        rest: 60,
                    },
                ]),
            });

            await saveTemplate({
                name: 'Pull Day',
                dayOfWeek: 2,
                isRestDay: false,
                exercises: buildItems([
                    { slug: 'deadlift', sets: 3, reps: '5', rest: 180 },
                    { slug: 'pull-up', sets: 3, reps: '6-10', rest: 120 },
                    { slug: 'barbell-row', sets: 3, reps: '8-10', rest: 120 },
                    { slug: 'face-pull', sets: 3, reps: '12-15', rest: 60 },
                    { slug: 'barbell-curl', sets: 3, reps: '10-12', rest: 60 },
                ]),
            });

            await saveTemplate({
                name: 'Legs & Core',
                dayOfWeek: 4,
                isRestDay: false,
                exercises: buildItems([
                    { slug: 'back-squat', sets: 4, reps: '5-8', rest: 150 },
                    {
                        slug: 'romanian-deadlift',
                        sets: 3,
                        reps: '8-10',
                        rest: 120,
                    },
                    { slug: 'leg-press', sets: 3, reps: '10-12', rest: 90 },
                    { slug: 'plank', sets: 3, reps: '60s', rest: 60 },
                ]),
            });

            await saveTemplate({
                name: 'Rest & Recovery',
                dayOfWeek: 6,
                isRestDay: true,
                exercises: [],
            });
        } catch (err) {
            Alert.alert('Starter Split Failed', String(err));
        } finally {
            setSeedingStarter(false);
        }
    };

    const viewedMonthShort = useMemo(() => {
        const d = new Date(viewYear, viewMonth, 1, 12, 0, 0);
        return d.toLocaleString(undefined, { month: 'short' });
    }, [viewYear, viewMonth]);

    const calendarListHeader = (
        <View style={styles.calendarHeaderStack}>
            {/* Streak & Monthly Stats Strip */}
            <View style={styles.streakRow}>
                <View style={styles.streakBox}>
                    <View style={styles.streakValRow}>
                        <Ionicons name="flame" size={16} color="#F59E0B" />
                        <Text style={styles.streakVal}>
                            {streakStats.planStreak}
                        </Text>
                    </View>
                    <Text style={styles.streakLabel}>Plan Streak</Text>
                </View>

                <View style={styles.streakBox}>
                    <View style={styles.streakValRow}>
                        <Ionicons name="repeat" size={16} color="#67C5AF" />
                        <Text style={styles.streakVal}>
                            {streakStats.weeklyStreak}w
                        </Text>
                    </View>
                    <Text style={styles.streakLabel}>Week Streak</Text>
                </View>

                <View style={styles.streakBox}>
                    <View style={styles.streakValRow}>
                        <Ionicons
                            name="checkmark-circle"
                            size={16}
                            color="#60A5FA"
                        />
                        <Text style={styles.streakVal}>
                            {streakStats.monthWorkoutDays}d
                        </Text>
                    </View>
                    <Text style={styles.streakLabel}>
                        {viewedMonthShort} Active
                    </Text>
                </View>
            </View>

            {/* Full Monthly Calendar */}
            <MonthlyCalendar
                year={viewYear}
                monthIndex={viewMonth}
                cells={monthCells}
                selectedDateKey={selectedDateKey}
                isCurrentMonth={isCurrentMonth}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                onJumpToday={handleJumpToday}
                onSelectDay={handleSelectDay}
            />

            {/* Selected Day Inspector & Inline Schedule Controls */}
            {selectedDay ? (
                <View style={styles.dayCard}>
                    <View style={styles.dayCardHeader}>
                        <View style={{ flex: 1, gap: 4 }}>
                            <View style={styles.badgeRow}>
                                <View
                                    style={[
                                        styles.statusBadge,
                                        {
                                            backgroundColor: `${STATUS_BADGE_META[selectedDay.status].color}22`,
                                            borderColor:
                                            STATUS_BADGE_META[
                                                selectedDay.status
                                                ].color,
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.statusBadgeText,
                                            {
                                                color: STATUS_BADGE_META[
                                                    selectedDay.status
                                                    ].color,
                                            },
                                        ]}
                                    >
                                        {
                                            STATUS_BADGE_META[
                                                selectedDay.status
                                                ].label
                                        }
                                    </Text>
                                </View>

                                {selectedDay.hasOverride && (
                                    <View style={styles.overrideTag}>
                                        <Text style={styles.overrideTagText}>
                                            CUSTOMIZED
                                        </Text>
                                    </View>
                                )}
                            </View>

                            <Text style={styles.dayCardDate}>
                                {formatFullDateLabel(selectedDay.dateKey)}
                            </Text>
                            <Text style={styles.dayCardPlanTitle}>
                                {selectedDay.status === 'cancelled'
                                    ? 'Session cancelled for this date'
                                    : selectedDay.status === 'rest'
                                        ? selectedDay.effectiveTemplate?.name ??
                                        'Rest & Recovery Day'
                                        : selectedDay.effectiveTemplate
                                            ? selectedDay.effectiveTemplate.name
                                            : selectedDay.setCount > 0
                                                ? `${selectedDay.setCount} ${selectedDay.setCount === 1 ? 'set' : 'sets'} logged (Freestyle)`
                                                : 'No session scheduled'}
                            </Text>
                        </View>

                        <Pressable
                            style={styles.closeDayBtn}
                            onPress={() => {
                                setSelectedDateKey(null);
                                setSwappingDay(false);
                            }}
                            hitSlop={6}
                        >
                            <Ionicons name="close" size={16} color="#94A3B8" />
                        </Pressable>
                    </View>

                    {/* Quick Day Override Controls */}
                    <View style={styles.dayActionRow}>
                        <Pressable
                            style={[
                                styles.dayActionBtn,
                                swappingDay && styles.dayActionBtnActive,
                            ]}
                            onPress={() => setSwappingDay((v) => !v)}
                        >
                            <Ionicons
                                name="swap-horizontal"
                                size={14}
                                color="#67C5AF"
                            />
                            <Text style={styles.dayActionText}>
                                {selectedDay.effectiveTemplate &&
                                !selectedDay.effectiveTemplate.isRestDay
                                    ? 'Swap Plan'
                                    : 'Assign Plan'}
                            </Text>
                        </Pressable>

                        <Pressable
                            style={[
                                styles.dayActionBtn,
                                selectedDay.status === 'rest' &&
                                styles.dayActionBtnPurple,
                            ]}
                            onPress={() =>
                                handleOverrideDay(selectedDay.dateKey, 'rest')
                            }
                        >
                            <Ionicons
                                name="moon-outline"
                                size={14}
                                color="#A78BFA"
                            />
                            <Text style={styles.dayActionText}>Rest</Text>
                        </Pressable>

                        {(selectedDay.effectiveTemplate ||
                                selectedDay.status === 'missed' ||
                                selectedDay.status === 'planned') &&
                            selectedDay.status !== 'cancelled' && (
                                <Pressable
                                    style={styles.dayActionBtn}
                                    onPress={() =>
                                        handleOverrideDay(
                                            selectedDay.dateKey,
                                            'cancelled',
                                        )
                                    }
                                >
                                    <Ionicons
                                        name="close-circle-outline"
                                        size={14}
                                        color="#F43F5E"
                                    />
                                    <Text style={styles.dayActionText}>
                                        Cancel
                                    </Text>
                                </Pressable>
                            )}

                        {selectedDay.hasOverride && (
                            <Pressable
                                style={styles.dayActionBtn}
                                onPress={() =>
                                    handleResetOverride(selectedDay.dateKey)
                                }
                            >
                                <Ionicons
                                    name="refresh"
                                    size={14}
                                    color="#F59E0B"
                                />
                                <Text style={styles.dayActionText}>Reset</Text>
                            </Pressable>
                        )}
                    </View>

                    {/* Inline Swap / Assign Template Drawer */}
                    {swappingDay && (
                        <View style={styles.swapBox}>
                            <Text style={styles.swapTitle}>
                                Pick a plan for this date only:
                            </Text>

                            {workoutTemplatesOnly.length === 0 ? (
                                <Text style={styles.swapEmpty}>
                                    No workout templates yet. Create one below.
                                </Text>
                            ) : (
                                <View style={styles.swapChipWrap}>
                                    {workoutTemplatesOnly.map((tpl) => {
                                        const isCurrent =
                                            selectedDay.effectiveTemplate
                                                ?.id === tpl.id &&
                                            selectedDay.status !== 'cancelled';
                                        return (
                                            <Pressable
                                                key={tpl.id}
                                                style={[
                                                    styles.swapChip,
                                                    isCurrent &&
                                                    styles.swapChipActive,
                                                ]}
                                                onPress={() =>
                                                    handleOverrideDay(
                                                        selectedDay.dateKey,
                                                        'template',
                                                        tpl.id,
                                                    )
                                                }
                                            >
                                                <Text
                                                    style={[
                                                        styles.swapChipText,
                                                        isCurrent &&
                                                        styles.swapChipTextActive,
                                                    ]}
                                                >
                                                    {tpl.name}
                                                </Text>
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            )}

                            <Pressable
                                style={styles.swapNewBtn}
                                onPress={() => {
                                    setSwappingDay(false);
                                    setEditingTemplate(null);
                                    setEditorVisible(true);
                                }}
                            >
                                <Ionicons
                                    name="add"
                                    size={14}
                                    color="#67C5AF"
                                />
                                <Text style={styles.swapNewBtnText}>
                                    Create New Template
                                </Text>
                            </Pressable>
                        </View>
                    )}

                    {/* Planned Exercises Preview + Quick Log Buttons */}
                    {selectedDay.effectiveTemplate &&
                        !selectedDay.effectiveTemplate.isRestDay &&
                        selectedDay.status !== 'cancelled' && (
                            <View style={styles.dayExList}>
                                <View style={styles.dayExHeader}>
                                    <Text style={styles.dayExOverline}>
                                        SCHEDULED EXERCISES
                                    </Text>
                                    <Pressable
                                        onPress={() => {
                                            setEditingTemplate(
                                                selectedDay.effectiveTemplate,
                                            );
                                            setEditorVisible(true);
                                        }}
                                        hitSlop={6}
                                    >
                                        <Text style={styles.editPlanLink}>
                                            Edit template
                                        </Text>
                                    </Pressable>
                                </View>

                                {selectedDay.effectiveTemplate.exercises.map(
                                    (item, idx) => {
                                        const ex = exerciseById.get(
                                            item.exerciseId,
                                        );
                                        if (!ex) return null;
                                        return (
                                            <View
                                                key={item.id}
                                                style={styles.dayExRow}
                                            >
                                                <Text
                                                    style={styles.dayExName}
                                                    numberOfLines={1}
                                                >
                                                    {idx + 1}. {ex.name} ·{' '}
                                                    <Text
                                                        style={styles.dayExSpec}
                                                    >
                                                        {item.targetSets}×
                                                        {item.targetReps}
                                                    </Text>
                                                </Text>

                                                {!ex.isArchived && (
                                                    <Pressable
                                                        style={
                                                            styles.logMiniBtn
                                                        }
                                                        onPress={() =>
                                                            jumpToExercise(
                                                                ex.slug,
                                                            )
                                                        }
                                                    >
                                                        <Text
                                                            style={
                                                                styles.logMiniBtnText
                                                            }
                                                        >
                                                            Log →
                                                        </Text>
                                                    </Pressable>
                                                )}
                                            </View>
                                        );
                                    },
                                )}
                            </View>
                        )}

                    {/* Direct Log CTA when day is today and open */}
                    {selectedDay.isToday &&
                        (!selectedDay.effectiveTemplate ||
                            selectedDay.effectiveTemplate.isRestDay) && (
                            <Pressable
                                style={styles.quickLogCta}
                                onPress={() => jumpToExercise()}
                            >
                                <Text style={styles.quickLogCtaText}>
                                    Open Log Tab →
                                </Text>
                            </Pressable>
                        )}
                </View>
            ) : (
                <Text style={styles.calendarHint}>
                    Tap any date above to inspect, swap, cancel, or mark a Rest
                    Day.
                </Text>
            )}

            {/* Embedded Logbook Header + Search & Tag Filter Bar */}
            <View style={styles.logbookHeaderCard}>
                <View style={styles.logbookTitleRow}>
                    <View>
                        <Text style={styles.logbookOverline}>LOGBOOK</Text>
                        <Text style={styles.logbookScopeTitle}>
                            {selectedDateKey
                                ? formatFullDateLabel(selectedDateKey)
                                : logScope === 'month'
                                    ? `${viewedMonthShort} ${viewYear}`
                                    : 'All Time'}{' '}
                            ({filteredSets.length})
                        </Text>
                    </View>

                    <View style={styles.logbookHeaderActions}>
                        {!selectedDateKey && (
                            <View style={styles.scopeToggle}>
                                <Pressable
                                    style={[
                                        styles.scopeBtn,
                                        logScope === 'month' &&
                                        styles.scopeBtnActive,
                                    ]}
                                    onPress={() => setLogScope('month')}
                                >
                                    <Text
                                        style={[
                                            styles.scopeBtnText,
                                            logScope === 'month' &&
                                            styles.scopeBtnTextActive,
                                        ]}
                                    >
                                        Month
                                    </Text>
                                </Pressable>

                                <Pressable
                                    style={[
                                        styles.scopeBtn,
                                        logScope === 'all' &&
                                        styles.scopeBtnActive,
                                    ]}
                                    onPress={() => setLogScope('all')}
                                >
                                    <Text
                                        style={[
                                            styles.scopeBtnText,
                                            logScope === 'all' &&
                                            styles.scopeBtnTextActive,
                                        ]}
                                    >
                                        All
                                    </Text>
                                </Pressable>
                            </View>
                        )}

                        <Pressable
                            style={[
                                styles.filterToggleBtn,
                                (showFilters || activeFilterCount > 0) &&
                                styles.filterToggleBtnActive,
                            ]}
                            onPress={() => setShowFilters((v) => !v)}
                        >
                            <Ionicons
                                name="options-outline"
                                size={15}
                                color={
                                    showFilters || activeFilterCount > 0
                                        ? '#67C5AF'
                                        : '#94A3B8'
                                }
                            />
                            {activeFilterCount > 0 && (
                                <Text style={styles.filterBadgeNum}>
                                    {activeFilterCount}
                                </Text>
                            )}
                        </Pressable>
                    </View>
                </View>

                {showFilters && (
                    <View style={styles.filterDrawer}>
                        <View style={styles.searchRow}>
                            <Ionicons name="search" size={16} color="#64748B" />
                            <TextInput
                                style={styles.searchInput}
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                placeholder="Filter sets by exercise, muscle, tag..."
                                placeholderTextColor="#64748B"
                                autoCorrect={false}
                            />
                            {searchQuery.length > 0 && (
                                <Pressable
                                    onPress={() => setSearchQuery('')}
                                    hitSlop={6}
                                >
                                    <Ionicons
                                        name="close-circle"
                                        size={16}
                                        color="#64748B"
                                    />
                                </Pressable>
                            )}
                        </View>

                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.filterChipStrip}
                        >
                            <Pressable
                                style={[
                                    styles.muscleChip,
                                    selectedMuscle === 'all' &&
                                    styles.muscleChipActive,
                                ]}
                                onPress={() => setSelectedMuscle('all')}
                            >
                                <Text
                                    style={[
                                        styles.muscleChipText,
                                        selectedMuscle === 'all' &&
                                        styles.muscleChipTextActive,
                                    ]}
                                >
                                    All Regions
                                </Text>
                            </Pressable>

                            {ALL_MUSCLE_GROUPS.map((group) => {
                                const active = selectedMuscle === group;
                                return (
                                    <Pressable
                                        key={group}
                                        style={[
                                            styles.muscleChip,
                                            active && styles.muscleChipActive,
                                        ]}
                                        onPress={() => setSelectedMuscle(group)}
                                    >
                                        <Text
                                            style={[
                                                styles.muscleChipText,
                                                active &&
                                                styles.muscleChipTextActive,
                                            ]}
                                        >
                                            {MUSCLE_GROUP_LABELS[group]}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>

                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.filterChipStrip}
                        >
                            {ALL_EXERCISE_TAGS.map((tag) => {
                                const active = selectedTags.includes(tag);
                                return (
                                    <Pressable
                                        key={tag}
                                        style={[
                                            styles.tagChip,
                                            active && styles.tagChipActive,
                                        ]}
                                        onPress={() => toggleTag(tag)}
                                    >
                                        <Text
                                            style={[
                                                styles.tagChipText,
                                                active &&
                                                styles.tagChipTextActive,
                                            ]}
                                        >
                                            #{EXERCISE_TAG_LABELS[tag]}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>

                        {activeFilterCount > 0 && (
                            <Pressable
                                style={styles.clearFiltersBtn}
                                onPress={clearLogFilters}
                            >
                                <Text style={styles.clearFiltersText}>
                                    Reset filters
                                </Text>
                            </Pressable>
                        )}
                    </View>
                )}
            </View>
        </View>
    );

    return (
        <ScreenShell>
            <View style={styles.topHeader}>
                <Text style={styles.screenTitle}>History & Plan</Text>

                <View style={styles.segmented}>
                    <Pressable
                        style={[
                            styles.segmentButton,
                            mode === 'calendar' && styles.segmentButtonActive,
                        ]}
                        onPress={() => setMode('calendar')}
                    >
                        <Text
                            style={[
                                styles.segmentText,
                                mode === 'calendar' && styles.segmentTextActive,
                            ]}
                        >
                            Calendar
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
                                mode === 'templates' &&
                                styles.segmentTextActive,
                            ]}
                        >
                            Templates ({templates.length})
                        </Text>
                    </Pressable>
                </View>
            </View>

            {mode === 'calendar' ? (
                <FlatList
                    data={filteredSets}
                    keyExtractor={(item) => String(item.id)}
                    keyboardShouldPersistTaps="handled"
                    ListHeaderComponent={calendarListHeader}
                    contentContainerStyle={[
                        styles.listContent,
                        { paddingBottom: contentBottomPadding },
                    ]}
                    ListEmptyComponent={
                        <View style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>
                                {activeFilterCount > 0
                                    ? 'No matching sets'
                                    : selectedDateKey
                                        ? 'No sets logged on this date'
                                        : 'No sets logged in this period'}
                            </Text>
                            <Text style={styles.emptyText}>
                                {activeFilterCount > 0
                                    ? 'Try clearing a muscle or tag filter to see more logs.'
                                    : 'Logged sets from the Log tab will show up right under your calendar.'}
                            </Text>
                            {activeFilterCount > 0 && (
                                <Pressable
                                    style={styles.starterBtn}
                                    onPress={clearLogFilters}
                                >
                                    <Text style={styles.starterBtnText}>
                                        Reset Filters
                                    </Text>
                                </Pressable>
                            )}
                        </View>
                    }
                    renderItem={({ item }) => {
                        const ex = exerciseById.get(item.exerciseId);
                        const exerciseName =
                            ex?.name ?? `Exercise #${item.exerciseId}`;
                        const loadType: LoadType = ex?.loadType ?? 'barbell';
                        const isDuration =
                            ex?.trackingMode === 'duration' ||
                            item.durationSeconds !== null;

                        const detailsLine = isDuration
                            ? `${formatDuration(item.durationSeconds ?? 0)}${item.weightKg > 0 ? ` · +${formatWeight(item.weightKg, unit)}` : ''} · Timed`
                            : `${formatWeightByLoadType(item.weightKg, loadType, unit)} × ${formatReps(item.reps)} · Est. 1RM: ${formatWeight(
                                calculateSet1RM(
                                    item.weightKg,
                                    item.reps,
                                    loadType,
                                    item.bodyweightKg,
                                ),
                                unit,
                            )} · @ ${formatWeight(item.bodyweightKg, unit)} BW`;

                        return (
                            <View style={styles.setCard}>
                                <View style={{ flex: 1 }}>
                                    <View style={styles.setHeaderRow}>
                                        <Text
                                            style={styles.setExercise}
                                            numberOfLines={1}
                                        >
                                            {exerciseName}
                                            {ex?.isArchived ? ' (Archived)' : ''}
                                        </Text>
                                        <Text style={styles.setDate}>
                                            {formatTimestamp(item.performedAt)}
                                        </Text>
                                    </View>
                                    <Text style={styles.setDetails}>
                                        {detailsLine}
                                    </Text>
                                </View>

                                <Pressable
                                    style={styles.deleteButton}
                                    onPress={() =>
                                        confirmDeleteSet(
                                            item,
                                            exerciseName,
                                            loadType,
                                            isDuration,
                                        )
                                    }
                                    hitSlop={6}
                                >
                                    <Text style={styles.deleteButtonText}>
                                        ✕
                                    </Text>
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
                    <View style={styles.templateActionsRow}>
                        <Pressable
                            style={styles.newTemplateBtn}
                            onPress={() => {
                                setEditingTemplate(null);
                                setEditorVisible(true);
                            }}
                        >
                            <Ionicons name="add" size={18} color="#0F172A" />
                            <Text style={styles.newTemplateBtnText}>
                                New Template
                            </Text>
                        </Pressable>
                    </View>

                    {templates.length === 0 ? (
                        <View style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>
                                Build Your Weekly Split
                            </Text>
                            <Text style={styles.emptyText}>
                                Plan Push / Pull / Legs or custom training days
                                with target rep ranges, rest timers, and Rest
                                Days.
                            </Text>

                            <Pressable
                                style={[
                                    styles.starterBtn,
                                    seedingStarter && styles.buttonDisabled,
                                ]}
                                onPress={handleSeedStarterSplit}
                                disabled={seedingStarter}
                            >
                                <Ionicons
                                    name="flash-outline"
                                    size={16}
                                    color="#67C5AF"
                                />
                                <Text style={styles.starterBtnText}>
                                    {seedingStarter
                                        ? 'Creating Starter Split...'
                                        : 'Load Starter Push / Pull / Legs'}
                                </Text>
                            </Pressable>
                        </View>
                    ) : (
                        templates.map((tpl) => {
                            const isToday =
                                tpl.dayOfWeek !== null &&
                                tpl.dayOfWeek === todayDow;
                            const dayLabel =
                                tpl.dayOfWeek !== null
                                    ? DAY_NAMES[tpl.dayOfWeek] ?? 'Flex'
                                    : 'Flex';

                            return (
                                <View
                                    key={tpl.id}
                                    style={[
                                        styles.templateCard,
                                        isToday && styles.templateCardToday,
                                    ]}
                                >
                                    <View style={styles.templateHeader}>
                                        <View style={{ flex: 1, gap: 4 }}>
                                            <View style={styles.badgeRow}>
                                                <View
                                                    style={[
                                                        styles.dayBadge,
                                                        isToday &&
                                                        styles.dayBadgeToday,
                                                    ]}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.dayBadgeText,
                                                            isToday &&
                                                            styles.dayBadgeTextToday,
                                                        ]}
                                                    >
                                                        {dayLabel}
                                                        {isToday
                                                            ? ' · TODAY'
                                                            : ''}
                                                    </Text>
                                                </View>

                                                {tpl.isRestDay && (
                                                    <View
                                                        style={styles.restBadge}
                                                    >
                                                        <Text
                                                            style={
                                                                styles.restBadgeText
                                                            }
                                                        >
                                                            REST DAY
                                                        </Text>
                                                    </View>
                                                )}
                                            </View>

                                            <Text style={styles.templateTitle}>
                                                {tpl.name}
                                            </Text>
                                        </View>

                                        <View style={styles.cardActionIcons}>
                                            <Pressable
                                                style={styles.iconActionBtn}
                                                onPress={() => {
                                                    setEditingTemplate(tpl);
                                                    setEditorVisible(true);
                                                }}
                                                hitSlop={6}
                                            >
                                                <Ionicons
                                                    name="pencil"
                                                    size={15}
                                                    color="#CBD5E1"
                                                />
                                            </Pressable>

                                            <Pressable
                                                style={styles.iconActionBtn}
                                                onPress={() =>
                                                    confirmDeleteTemplate(tpl)
                                                }
                                                hitSlop={6}
                                            >
                                                <Ionicons
                                                    name="trash-outline"
                                                    size={15}
                                                    color="#F43F5E"
                                                />
                                            </Pressable>
                                        </View>
                                    </View>

                                    {tpl.isRestDay ? (
                                        <Text style={styles.restDayNote}>
                                            Active recovery, mobility, or full
                                            rest — no lifting sets scheduled.
                                        </Text>
                                    ) : (
                                        <View style={styles.templateExList}>
                                            {tpl.exercises.map((item, idx) => {
                                                const ex = exerciseById.get(
                                                    item.exerciseId,
                                                );
                                                const exName =
                                                    ex?.name ??
                                                    `Exercise #${item.exerciseId}`;
                                                const isArchived =
                                                    ex?.isArchived ?? false;

                                                return (
                                                    <View
                                                        key={item.id}
                                                        style={
                                                            styles.templateExRow
                                                        }
                                                    >
                                                        <Pressable
                                                            style={
                                                                styles.templateExMain
                                                            }
                                                            onPress={() => {
                                                                if (
                                                                    ex &&
                                                                    !isArchived
                                                                ) {
                                                                    jumpToExercise(
                                                                        ex.slug,
                                                                    );
                                                                }
                                                            }}
                                                        >
                                                            <Text
                                                                style={
                                                                    styles.templateExIndex
                                                                }
                                                            >
                                                                {idx + 1}.
                                                            </Text>
                                                            <View
                                                                style={{
                                                                    flex: 1,
                                                                }}
                                                            >
                                                                <Text
                                                                    style={[
                                                                        styles.templateExName,
                                                                        isArchived &&
                                                                        styles.archivedText,
                                                                    ]}
                                                                    numberOfLines={
                                                                        1
                                                                    }
                                                                >
                                                                    {exName}
                                                                    {isArchived
                                                                        ? ' (Archived)'
                                                                        : ''}
                                                                </Text>
                                                                <Text
                                                                    style={
                                                                        styles.templateExSpec
                                                                    }
                                                                >
                                                                    {
                                                                        item.targetSets
                                                                    }{' '}
                                                                    ×{' '}
                                                                    {
                                                                        item.targetReps
                                                                    }
                                                                    {item.restSeconds
                                                                        ? ` · Rest ${item.restSeconds}s`
                                                                        : ''}
                                                                </Text>
                                                            </View>
                                                        </Pressable>

                                                        <View
                                                            style={
                                                                styles.templateExBtns
                                                            }
                                                        >
                                                            {item.restSeconds ? (
                                                                <Pressable
                                                                    style={
                                                                        styles.restMiniBtn
                                                                    }
                                                                    onPress={() =>
                                                                        startTimer(
                                                                            item.restSeconds ??
                                                                            90,
                                                                        )
                                                                    }
                                                                    hitSlop={6}
                                                                >
                                                                    <Ionicons
                                                                        name="timer-outline"
                                                                        size={14}
                                                                        color="#94A3B8"
                                                                    />
                                                                </Pressable>
                                                            ) : null}

                                                            {ex &&
                                                            !isArchived ? (
                                                                <Pressable
                                                                    style={
                                                                        styles.logMiniBtn
                                                                    }
                                                                    onPress={() =>
                                                                        jumpToExercise(
                                                                            ex.slug,
                                                                        )
                                                                    }
                                                                    hitSlop={6}
                                                                >
                                                                    <Text
                                                                        style={
                                                                            styles.logMiniBtnText
                                                                        }
                                                                    >
                                                                        Log →
                                                                    </Text>
                                                                </Pressable>
                                                            ) : null}
                                                        </View>
                                                    </View>
                                                );
                                            })}
                                        </View>
                                    )}
                                </View>
                            );
                        })
                    )}
                </ScrollView>
            )}

            <TemplateEditorModal
                visible={editorVisible}
                initialTemplate={editingTemplate}
                activeExercises={exercises}
                allExercises={allExercises}
                onSave={handleSaveTemplate}
                onClose={() => setEditorVisible(false)}
            />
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
    calendarHeaderStack: {
        gap: 10,
        marginBottom: 4,
    },
    streakRow: {
        flexDirection: 'row',
        gap: 8,
    },
    streakBox: {
        flex: 1,
        backgroundColor: '#1E293B',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#334155',
        paddingVertical: 10,
        paddingHorizontal: 8,
        alignItems: 'center',
        gap: 3,
    },
    streakValRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    streakVal: {
        color: '#F8FAFC',
        fontSize: 17,
        fontWeight: '800',
    },
    streakLabel: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '600',
    },
    calendarHint: {
        color: '#64748B',
        fontSize: 12,
        textAlign: 'center',
        paddingVertical: 2,
    },
    dayCard: {
        backgroundColor: '#1E293B',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: '#67C5AF66',
        padding: 14,
        gap: 10,
    },
    dayCardHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 8,
    },
    statusBadge: {
        borderRadius: 7,
        borderWidth: 1,
        paddingHorizontal: 8,
        paddingVertical: 2,
    },
    statusBadgeText: {
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 0.6,
    },
    overrideTag: {
        backgroundColor: '#F59E0B22',
        borderWidth: 1,
        borderColor: '#F59E0B66',
        borderRadius: 7,
        paddingHorizontal: 7,
        paddingVertical: 2,
    },
    overrideTagText: {
        color: '#F59E0B',
        fontSize: 9,
        fontWeight: '800',
        letterSpacing: 0.6,
    },
    dayCardDate: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '600',
    },
    dayCardPlanTitle: {
        color: '#F8FAFC',
        fontSize: 16,
        fontWeight: '800',
    },
    closeDayBtn: {
        width: 28,
        height: 28,
        borderRadius: 8,
        backgroundColor: '#0F172A',
        alignItems: 'center',
        justifyContent: 'center',
    },
    dayActionRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    dayActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: '#0F172A',
        borderWidth: 1,
        borderColor: '#334155',
        borderRadius: 9,
        paddingHorizontal: 10,
        paddingVertical: 7,
    },
    dayActionBtnActive: {
        borderColor: '#67C5AF',
        backgroundColor: '#67C5AF1A',
    },
    dayActionBtnPurple: {
        borderColor: '#A78BFA',
        backgroundColor: '#A78BFA1A',
    },
    dayActionText: {
        color: '#E2E8F0',
        fontSize: 12,
        fontWeight: '700',
    },
    swapBox: {
        backgroundColor: '#0F172A',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 10,
        gap: 8,
    },
    swapTitle: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '700',
    },
    swapEmpty: {
        color: '#64748B',
        fontSize: 12,
    },
    swapChipWrap: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    swapChip: {
        backgroundColor: '#1E293B',
        borderWidth: 1,
        borderColor: '#334155',
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 6,
    },
    swapChipActive: {
        borderColor: '#67C5AF',
        backgroundColor: '#67C5AF22',
    },
    swapChipText: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
    },
    swapChipTextActive: {
        color: '#67C5AF',
    },
    swapNewBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 4,
        paddingTop: 2,
    },
    swapNewBtnText: {
        color: '#67C5AF',
        fontSize: 12,
        fontWeight: '800',
    },
    dayExList: {
        borderTopWidth: 1,
        borderTopColor: '#334155',
        paddingTop: 8,
        gap: 7,
    },
    dayExHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    dayExOverline: {
        color: '#64748B',
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 0.7,
    },
    editPlanLink: {
        color: '#67C5AF',
        fontSize: 11,
        fontWeight: '700',
    },
    dayExRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    dayExName: {
        flex: 1,
        color: '#F8FAFC',
        fontSize: 13,
        fontWeight: '700',
    },
    dayExSpec: {
        color: '#94A3B8',
        fontWeight: '600',
    },
    quickLogCta: {
        backgroundColor: '#67C5AF22',
        borderWidth: 1,
        borderColor: '#67C5AF66',
        borderRadius: 10,
        paddingVertical: 9,
        alignItems: 'center',
    },
    quickLogCtaText: {
        color: '#67C5AF',
        fontSize: 13,
        fontWeight: '800',
    },
    logbookHeaderCard: {
        backgroundColor: '#1E293B',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 12,
        gap: 10,
    },
    logbookTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    logbookOverline: {
        color: '#67C5AF',
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 0.8,
    },
    logbookScopeTitle: {
        color: '#F8FAFC',
        fontSize: 15,
        fontWeight: '800',
        marginTop: 1,
    },
    logbookHeaderActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    scopeToggle: {
        flexDirection: 'row',
        backgroundColor: '#0F172A',
        borderRadius: 9,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 2,
    },
    scopeBtn: {
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderRadius: 7,
    },
    scopeBtnActive: {
        backgroundColor: '#67C5AF22',
    },
    scopeBtnText: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '700',
    },
    scopeBtnTextActive: {
        color: '#67C5AF',
    },
    filterToggleBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: '#0F172A',
        borderWidth: 1,
        borderColor: '#334155',
        borderRadius: 9,
        paddingHorizontal: 9,
        paddingVertical: 7,
    },
    filterToggleBtnActive: {
        borderColor: '#67C5AF66',
        backgroundColor: '#67C5AF1A',
    },
    filterBadgeNum: {
        color: '#67C5AF',
        fontSize: 11,
        fontWeight: '800',
    },
    filterDrawer: {
        gap: 8,
        paddingTop: 6,
        borderTopWidth: 1,
        borderTopColor: '#334155',
    },
    searchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#0F172A',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 10,
        gap: 8,
    },
    searchInput: {
        flex: 1,
        color: '#F8FAFC',
        fontSize: 13,
        paddingVertical: 8,
    },
    filterChipStrip: {
        gap: 6,
    },
    muscleChip: {
        backgroundColor: '#0F172A',
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 10,
        paddingVertical: 5,
    },
    muscleChipActive: {
        backgroundColor: '#67C5AF22',
        borderColor: '#67C5AF',
    },
    muscleChipText: {
        color: '#CBD5E1',
        fontSize: 11,
        fontWeight: '700',
    },
    muscleChipTextActive: {
        color: '#67C5AF',
    },
    tagChip: {
        backgroundColor: '#0F172A',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 9,
        paddingVertical: 4,
    },
    tagChipActive: {
        backgroundColor: '#60A5FA22',
        borderColor: '#60A5FA',
    },
    tagChipText: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '700',
    },
    tagChipTextActive: {
        color: '#60A5FA',
    },
    clearFiltersBtn: {
        alignSelf: 'flex-end',
    },
    clearFiltersText: {
        color: '#67C5AF',
        fontSize: 11,
        fontWeight: '700',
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
        gap: 10,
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
    templateActionsRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
    },
    newTemplateBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: '#67C5AF',
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 9,
    },
    newTemplateBtnText: {
        color: '#0F172A',
        fontSize: 13,
        fontWeight: '800',
    },
    starterBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: '#67C5AF22',
        borderWidth: 1,
        borderColor: '#67C5AF66',
        borderRadius: 10,
        paddingVertical: 11,
        marginTop: 2,
    },
    starterBtnText: {
        color: '#67C5AF',
        fontSize: 13,
        fontWeight: '800',
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    templateCard: {
        backgroundColor: '#1E293B',
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: '#334155',
        gap: 10,
    },
    templateCardToday: {
        borderColor: '#67C5AF',
    },
    templateHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 10,
    },
    badgeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    dayBadge: {
        backgroundColor: '#0F172A',
        borderRadius: 7,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 8,
        paddingVertical: 3,
    },
    dayBadgeToday: {
        backgroundColor: '#67C5AF22',
        borderColor: '#67C5AF',
    },
    dayBadgeText: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 0.6,
    },
    dayBadgeTextToday: {
        color: '#67C5AF',
    },
    restBadge: {
        backgroundColor: '#60A5FA1A',
        borderRadius: 7,
        borderWidth: 1,
        borderColor: '#60A5FA66',
        paddingHorizontal: 8,
        paddingVertical: 3,
    },
    restBadgeText: {
        color: '#60A5FA',
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 0.6,
    },
    templateTitle: {
        color: '#F8FAFC',
        fontSize: 17,
        fontWeight: '800',
    },
    cardActionIcons: {
        flexDirection: 'row',
        gap: 6,
    },
    iconActionBtn: {
        width: 32,
        height: 32,
        borderRadius: 9,
        backgroundColor: '#0F172A',
        alignItems: 'center',
        justifyContent: 'center',
    },
    restDayNote: {
        color: '#94A3B8',
        fontSize: 13,
        lineHeight: 18,
    },
    templateExList: {
        borderTopWidth: 1,
        borderTopColor: '#334155',
        paddingTop: 6,
        gap: 6,
    },
    templateExRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 6,
        gap: 8,
    },
    templateExMain: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    templateExIndex: {
        color: '#67C5AF',
        fontSize: 12,
        fontWeight: '800',
        width: 18,
    },
    templateExName: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: '700',
    },
    archivedText: {
        color: '#64748B',
    },
    templateExSpec: {
        color: '#94A3B8',
        fontSize: 12,
        marginTop: 1,
    },
    templateExBtns: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    restMiniBtn: {
        width: 30,
        height: 28,
        borderRadius: 8,
        backgroundColor: '#0F172A',
        borderWidth: 1,
        borderColor: '#334155',
        alignItems: 'center',
        justifyContent: 'center',
    },
    logMiniBtn: {
        backgroundColor: '#67C5AF22',
        borderWidth: 1,
        borderColor: '#67C5AF66',
        borderRadius: 8,
        paddingHorizontal: 9,
        paddingVertical: 5,
    },
    logMiniBtnText: {
        color: '#67C5AF',
        fontSize: 11,
        fontWeight: '800',
    },
});