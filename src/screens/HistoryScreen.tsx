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
    View,
} from 'react-native';
import { ScreenShell } from '../components/ScreenShell';
import { TemplateEditorModal } from '../components/TemplateEditorModal';
import { useRestTimerControls } from '../context/RestTimerContext';
import { SaveWorkoutTemplateParams } from '../db/repositories';
import { calculateSet1RM } from '../engine/rankEngine';
import { useDockInset } from '../hooks/useDockInset';
import { RootTabParamList } from '../navigation/types';
import { useWorkoutStore } from '../store/useWorkoutStore';
import {
    Exercise,
    LoadType,
    WeightUnit,
    WorkoutSet,
    WorkoutTemplateWithExercises,
} from '../types';
import {
    formatDuration,
    formatWeight,
    toDisplayWeight,
} from '../utils/units';

type HistoryMode = 'logbook' | 'templates';
type Props = BottomTabScreenProps<RootTabParamList, 'History'>;

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getTodayDayOfWeek(): number {
    // Converts JS getDay() (0 = Sun .. 6 = Sat) to 0 = Mon .. 6 = Sun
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
    const [mode, setMode] = useState<HistoryMode>('logbook');
    const [editorVisible, setEditorVisible] = useState(false);
    const [editingTemplate, setEditingTemplate] =
        useState<WorkoutTemplateWithExercises | null>(null);
    const [seedingStarter, setSeedingStarter] = useState(false);

    const profile = useWorkoutStore((s) => s.profile);
    const allSets = useWorkoutStore((s) => s.allSets);
    const exercises = useWorkoutStore((s) => s.exercises);
    const allExercises = useWorkoutStore((s) => s.allExercises);
    const templates = useWorkoutStore((s) => s.templates);
    const deleteSet = useWorkoutStore((s) => s.deleteSet);
    const saveTemplate = useWorkoutStore((s) => s.saveTemplate);
    const deleteTemplate = useWorkoutStore((s) => s.deleteTemplate);

    const { startTimer } = useRestTimerControls();
    const { contentBottomPadding } = useDockInset();

    const unit: WeightUnit = profile?.unit ?? 'kg';
    const todayDow = getTodayDayOfWeek();

    const exerciseById = useMemo(() => {
        const map = new Map<number, Exercise>();
        for (const ex of allExercises) {
            map.set(ex.id, ex);
        }
        return map;
    }, [allExercises]);

    const jumpToExercise = (slug: string, restSeconds?: number | null) => {
        navigation.navigate('Log', {
            exerciseSlug: slug,
            ts: Date.now(),
        });
        if (restSeconds && restSeconds > 0) {
            // Let user trigger rest manually on Log, no auto-start surprise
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
                    { slug: 'incline-db-press', sets: 3, reps: '8-12', rest: 90 },
                    { slug: 'lateral-raise', sets: 3, reps: '12-15', rest: 60 },
                    { slug: 'tricep-pushdown', sets: 3, reps: '10-12', rest: 60 },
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
                    { slug: 'romanian-deadlift', sets: 3, reps: '8-10', rest: 120 },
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

    return (
        <ScreenShell>
            <View style={styles.topHeader}>
                <Text style={styles.screenTitle}>History & Plan</Text>

                <View style={styles.segmented}>
                    <Pressable
                        style={[
                            styles.segmentButton,
                            mode === 'logbook' && styles.segmentButtonActive,
                        ]}
                        onPress={() => setMode('logbook')}
                    >
                        <Text
                            style={[
                                styles.segmentText,
                                mode === 'logbook' && styles.segmentTextActive,
                            ]}
                        >
                            Logbook ({allSets.length})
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

            {mode === 'logbook' ? (
                <FlatList
                    data={allSets}
                    keyExtractor={(item) => String(item.id)}
                    contentContainerStyle={[
                        styles.listContent,
                        { paddingBottom: contentBottomPadding },
                    ]}
                    ListEmptyComponent={
                        <View style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>
                                No sets recorded yet
                            </Text>
                            <Text style={styles.emptyText}>
                                Logged sets from the Log tab will appear here in
                                chronological order.
                            </Text>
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
                    {/* Action Bar */}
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
                                                                        item.restSeconds,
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
                                                                            item.restSeconds,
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