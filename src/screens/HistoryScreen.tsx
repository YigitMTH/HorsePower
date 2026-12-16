import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import React, { useMemo, useState } from 'react';
import {
    Alert,
    FlatList,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import {
    DayInspectorCard,
    formatFullDateLabel,
} from '../components/DayInspectorCard';
import { LogbookFilterBar, LogScope } from '../components/LogbookFilterBar';
import { MonthlyCalendar } from '../components/MonthlyCalendar';
import { ScreenShell } from '../components/ScreenShell';
import { TemplateEditorModal } from '../components/TemplateEditorModal';
import { TemplatesTabView } from '../components/TemplatesTabView';
import { useRestTimerControls } from '../context/RestTimerContext';
import {
    EXERCISE_TAG_LABELS,
    MUSCLE_GROUP_LABELS,
} from '../data/rankStandards';
import { SaveWorkoutTemplateParams } from '../db/repositories';
import {
    buildCalendarLookupMaps,
    buildMonthGrid,
    calculateCalendarStreaks,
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
type Props = BottomTabScreenProps<RootTabParamList, 'History'>;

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

export function HistoryScreen({ navigation }: Props) {
    const now = new Date();
    const todayKey = toCalendarDateKey(now);
    const todayDow = getTodayDayOfWeek();

    const [mode, setMode] = useState<HistoryMode>('calendar');
    const [viewYear, setViewYear] = useState<number>(now.getFullYear());
    const [viewMonth, setViewMonth] = useState<number>(now.getMonth());
    const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
    const [swappingDay, setSwappingDay] = useState<boolean>(false);

    const [logScope, setLogScope] = useState<LogScope>('month');
    const [showFilters, setShowFilters] = useState<boolean>(false);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'all'>(
        'all',
    );
    const [selectedTags, setSelectedTags] = useState<ExerciseTag[]>([]);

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

    const viewedMonthShort = useMemo(() => {
        const d = new Date(viewYear, viewMonth, 1, 12, 0, 0);
        return d.toLocaleString(undefined, { month: 'short' });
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
                const nameMatch = ex?.name.toLowerCase().includes(q) ?? false;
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

    const scopeTitle = selectedDateKey
        ? formatFullDateLabel(selectedDateKey)
        : logScope === 'month'
            ? `${viewedMonthShort} ${viewYear}`
            : 'All Time';

    const calendarListHeader = (
        <View style={styles.calendarHeaderStack}>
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

            {selectedDay ? (
                <DayInspectorCard
                    day={selectedDay}
                    workoutTemplates={workoutTemplatesOnly}
                    exerciseById={exerciseById}
                    swapping={swappingDay}
                    onToggleSwap={() => setSwappingDay((v) => !v)}
                    onClose={() => {
                        setSelectedDateKey(null);
                        setSwappingDay(false);
                    }}
                    onOverrideDay={handleOverrideDay}
                    onResetOverride={handleResetOverride}
                    onEditTemplate={(tpl) => {
                        setEditingTemplate(tpl);
                        setEditorVisible(true);
                    }}
                    onCreateTemplate={() => {
                        setSwappingDay(false);
                        setEditingTemplate(null);
                        setEditorVisible(true);
                    }}
                    onJumpToExercise={jumpToExercise}
                />
            ) : (
                <Text style={styles.calendarHint}>
                    Tap any date above to inspect, swap, or mark a Rest Day.
                </Text>
            )}

            <LogbookFilterBar
                scopeTitle={scopeTitle}
                count={filteredSets.length}
                showScopeToggle={!selectedDateKey}
                logScope={logScope}
                onChangeScope={setLogScope}
                showFilters={showFilters}
                onToggleFilters={() => setShowFilters((v) => !v)}
                activeFilterCount={activeFilterCount}
                searchQuery={searchQuery}
                onChangeSearch={setSearchQuery}
                selectedMuscle={selectedMuscle}
                onChangeMuscle={setSelectedMuscle}
                selectedTags={selectedTags}
                onToggleTag={toggleTag}
                onClearFilters={clearLogFilters}
            />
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
                                    style={styles.resetEmptyBtn}
                                    onPress={clearLogFilters}
                                >
                                    <Text style={styles.resetEmptyBtnText}>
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
                                    ex?.slug,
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
                <TemplatesTabView
                    templates={templates}
                    exerciseById={exerciseById}
                    todayDow={todayDow}
                    seedingStarter={seedingStarter}
                    contentBottomPadding={contentBottomPadding}
                    onNewTemplate={() => {
                        setEditingTemplate(null);
                        setEditorVisible(true);
                    }}
                    onEditTemplate={(tpl) => {
                        setEditingTemplate(tpl);
                        setEditorVisible(true);
                    }}
                    onDeleteTemplate={confirmDeleteTemplate}
                    onSeedStarterSplit={handleSeedStarterSplit}
                    onJumpToExercise={(slug) => jumpToExercise(slug)}
                    onStartTimer={startTimer}
                />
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
    resetEmptyBtn: {
        alignItems: 'center',
        backgroundColor: '#67C5AF22',
        borderWidth: 1,
        borderColor: '#67C5AF66',
        borderRadius: 10,
        paddingVertical: 10,
    },
    resetEmptyBtnText: {
        color: '#67C5AF',
        fontSize: 13,
        fontWeight: '800',
    },
});