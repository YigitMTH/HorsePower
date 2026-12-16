import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
    Alert,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SaveWorkoutTemplateParams } from '../db/repositories';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { Exercise, WorkoutTemplateWithExercises } from '../types';
import { TemplateExercisePicker } from './TemplateExercisePicker';

const DAY_OPTIONS: { value: number | null; label: string }[] = [
    { value: null, label: 'Flex' },
    { value: 0, label: 'Mon' },
    { value: 1, label: 'Tue' },
    { value: 2, label: 'Wed' },
    { value: 3, label: 'Thu' },
    { value: 4, label: 'Fri' },
    { value: 5, label: 'Sat' },
    { value: 6, label: 'Sun' },
];

interface DraftTemplateExercise {
    key: string;
    exerciseId: number;
    targetSets: string;
    targetReps: string;
    restSeconds: string;
}

interface TemplateEditorModalProps {
    visible: boolean;
    initialTemplate: WorkoutTemplateWithExercises | null;
    activeExercises: Exercise[];
    allExercises: Exercise[];
    onSave: (params: SaveWorkoutTemplateParams) => Promise<void>;
    onClose: () => void;
}

export function TemplateEditorModal({
                                        visible,
                                        initialTemplate,
                                        activeExercises,
                                        allExercises,
                                        onSave,
                                        onClose,
                                    }: TemplateEditorModalProps) {
    const insets = useSafeAreaInsets();
    const existingTemplates = useWorkoutStore((s) => s.templates);

    const [name, setName] = useState('');
    const [dayOfWeek, setDayOfWeek] = useState<number | null>(null);
    const [isRestDay, setIsRestDay] = useState(false);
    const [draftItems, setDraftItems] = useState<DraftTemplateExercise[]>([]);
    const [saving, setSaving] = useState(false);
    const [pickingExercises, setPickingExercises] = useState(false);

    const exerciseById = useMemo(() => {
        const map = new Map<number, Exercise>();
        for (const ex of allExercises) {
            map.set(ex.id, ex);
        }
        return map;
    }, [allExercises]);

    const addedCounts = useMemo(() => {
        const counts: Record<number, number> = {};
        for (const item of draftItems) {
            counts[item.exerciseId] = (counts[item.exerciseId] ?? 0) + 1;
        }
        return counts;
    }, [draftItems]);

    const conflictingTemplates = useMemo(() => {
        if (dayOfWeek === null) return [];
        return existingTemplates.filter(
            (tpl) =>
                tpl.dayOfWeek === dayOfWeek && tpl.id !== initialTemplate?.id,
        );
    }, [existingTemplates, dayOfWeek, initialTemplate?.id]);

    const selectedDayLabel =
        DAY_OPTIONS.find((d) => d.value === dayOfWeek)?.label ?? 'Flex';

    useEffect(() => {
        if (!visible) return;

        setPickingExercises(false);

        if (initialTemplate) {
            setName(initialTemplate.name);
            setDayOfWeek(initialTemplate.dayOfWeek);
            setIsRestDay(initialTemplate.isRestDay);
            setDraftItems(
                initialTemplate.exercises.map((item, idx) => ({
                    key: `${item.exerciseId}-${idx}-${item.id}`,
                    exerciseId: item.exerciseId,
                    targetSets: String(item.targetSets),
                    targetReps: item.targetReps,
                    restSeconds:
                        item.restSeconds !== null ? String(item.restSeconds) : '',
                })),
            );
        } else {
            setName('');
            setDayOfWeek(null);
            setIsRestDay(false);
            setDraftItems([]);
        }
    }, [visible, initialTemplate]);

    const handleAddExercise = (exercise: Exercise) => {
        const isDuration = exercise.trackingMode === 'duration';
        setDraftItems((prev) => [
            ...prev,
            {
                key: `${exercise.id}-${Date.now()}-${prev.length}`,
                exerciseId: exercise.id,
                targetSets: '3',
                targetReps: isDuration ? '60s' : '8-12',
                restSeconds: isDuration ? '60' : '90',
            },
        ]);
    };

    const handleRemoveItem = (key: string) => {
        setDraftItems((prev) => prev.filter((item) => item.key !== key));
    };

    const handleMoveItem = (index: number, direction: -1 | 1) => {
        setDraftItems((prev) => {
            const targetIndex = index + direction;
            if (targetIndex < 0 || targetIndex >= prev.length) return prev;
            const next = [...prev];
            const [moved] = next.splice(index, 1);
            next.splice(targetIndex, 0, moved);
            return next;
        });
    };

    const handleUpdateItem = (
        key: string,
        field: 'targetSets' | 'targetReps' | 'restSeconds',
        value: string,
    ) => {
        setDraftItems((prev) =>
            prev.map((item) =>
                item.key === key ? { ...item, [field]: value } : item,
            ),
        );
    };

    const commitSave = async (
        trimmedName: string,
        parsedExercises: SaveWorkoutTemplateParams['exercises'],
        conflictsToMove: WorkoutTemplateWithExercises[],
    ) => {
        setSaving(true);
        try {
            for (const conflict of conflictsToMove) {
                await onSave({
                    id: conflict.id,
                    name: conflict.name,
                    dayOfWeek: null,
                    isRestDay: conflict.isRestDay,
                    exercises: conflict.exercises.map((e) => ({
                        exerciseId: e.exerciseId,
                        targetSets: e.targetSets,
                        targetReps: e.targetReps,
                        restSeconds: e.restSeconds,
                    })),
                });
            }

            await onSave({
                id: initialTemplate?.id,
                name: trimmedName,
                dayOfWeek,
                isRestDay,
                exercises: isRestDay ? [] : parsedExercises,
            });
            onClose();
        } catch (err) {
            Alert.alert('Save Failed', String(err));
        } finally {
            setSaving(false);
        }
    };

    const handleSave = () => {
        if (saving) return;

        const trimmedName = name.trim();
        if (!trimmedName) {
            Alert.alert(
                'Missing Name',
                'Give this template a name (e.g. Push Day).',
            );
            return;
        }

        if (!isRestDay && draftItems.length === 0) {
            Alert.alert(
                'No Exercises',
                'Add at least one exercise, or toggle Rest Day on.',
            );
            return;
        }

        const parsedExercises = draftItems.map((item) => {
            const parsedSets = Number.parseInt(item.targetSets.trim(), 10);
            const parsedRest =
                item.restSeconds.trim() === ''
                    ? null
                    : Number.parseInt(item.restSeconds.trim(), 10);

            return {
                exerciseId: item.exerciseId,
                targetSets:
                    Number.isInteger(parsedSets) && parsedSets > 0
                        ? Math.min(20, parsedSets)
                        : 3,
                targetReps: item.targetReps.trim() || '8-12',
                restSeconds:
                    parsedRest !== null &&
                    Number.isInteger(parsedRest) &&
                    parsedRest > 0
                        ? Math.min(600, parsedRest)
                        : null,
            };
        });

        if (conflictingTemplates.length > 0) {
            const names = conflictingTemplates
                .map((t) => `"${t.name}"`)
                .join(', ');
            Alert.alert(
                `${selectedDayLabel} Already Assigned`,
                `${names} is currently assigned to ${selectedDayLabel}. Move it to Flex and assign "${trimmedName}" to ${selectedDayLabel}?`,
                [
                    { text: 'Cancel', style: 'cancel' },
                    {
                        text: 'Move to Flex & Save',
                        onPress: () => {
                            commitSave(
                                trimmedName,
                                parsedExercises,
                                conflictingTemplates,
                            ).catch(() => {});
                        },
                    },
                ],
            );
            return;
        }

        commitSave(trimmedName, parsedExercises, []).catch(() => {});
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            onRequestClose={() => {
                if (pickingExercises) {
                    setPickingExercises(false);
                } else {
                    onClose();
                }
            }}
            statusBarTranslucent
        >
            <View
                style={[
                    styles.container,
                    {
                        paddingTop: insets.top + 10,
                        paddingBottom: Math.max(insets.bottom, 14),
                    },
                ]}
            >
                {pickingExercises ? (
                    <TemplateExercisePicker
                        activeExercises={activeExercises}
                        addedCounts={addedCounts}
                        totalDraftCount={draftItems.length}
                        onAddExercise={handleAddExercise}
                        onDone={() => setPickingExercises(false)}
                    />
                ) : (
                    <>
                        <View style={styles.header}>
                            <Text style={styles.title}>
                                {initialTemplate
                                    ? 'Edit Template'
                                    : 'New Template'}
                            </Text>

                            <Pressable
                                style={styles.closeButton}
                                onPress={onClose}
                                hitSlop={8}
                            >
                                <Ionicons
                                    name="close"
                                    size={20}
                                    color="#CBD5E1"
                                />
                            </Pressable>
                        </View>

                        <ScrollView
                            contentContainerStyle={styles.formScroll}
                            keyboardShouldPersistTaps="handled"
                        >
                            <View style={styles.fieldGroup}>
                                <Text style={styles.fieldLabel}>
                                    Template Name
                                </Text>
                                <TextInput
                                    style={styles.input}
                                    value={name}
                                    onChangeText={setName}
                                    placeholder={
                                        isRestDay
                                            ? 'Sunday Rest & Walk'
                                            : 'Push Day / Upper A'
                                    }
                                    placeholderTextColor="#64748B"
                                />
                            </View>

                            <View style={styles.fieldGroup}>
                                <Text style={styles.fieldLabel}>
                                    Scheduled Day
                                </Text>
                                <View style={styles.dayGrid}>
                                    {DAY_OPTIONS.map((opt) => {
                                        const active = dayOfWeek === opt.value;
                                        return (
                                            <Pressable
                                                key={opt.label}
                                                style={[
                                                    styles.dayChip,
                                                    active &&
                                                    styles.dayChipActive,
                                                ]}
                                                onPress={() =>
                                                    setDayOfWeek(opt.value)
                                                }
                                            >
                                                <Text
                                                    style={[
                                                        styles.dayChipText,
                                                        active &&
                                                        styles.dayChipTextActive,
                                                    ]}
                                                >
                                                    {opt.label}
                                                </Text>
                                            </Pressable>
                                        );
                                    })}
                                </View>

                                {conflictingTemplates.length > 0 && (
                                    <View style={styles.conflictBanner}>
                                        <Text style={styles.conflictText}>
                                            {selectedDayLabel} is currently set
                                            to{' '}
                                            {conflictingTemplates
                                                .map((t) => `"${t.name}"`)
                                                .join(', ')}
                                            . Saving will move it to Flex.
                                        </Text>
                                    </View>
                                )}
                            </View>

                            <View style={styles.restToggleCard}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.restToggleTitle}>
                                        Rest / Recovery Day
                                    </Text>
                                    <Text style={styles.restToggleSub}>
                                        Mark this day on your weekly split with
                                        no lifting plan.
                                    </Text>
                                </View>
                                <Switch
                                    value={isRestDay}
                                    onValueChange={setIsRestDay}
                                    trackColor={{
                                        false: '#334155',
                                        true: '#67C5AF66',
                                    }}
                                    thumbColor={
                                        isRestDay ? '#67C5AF' : '#94A3B8'
                                    }
                                />
                            </View>

                            {!isRestDay && (
                                <View style={styles.fieldGroup}>
                                    <View style={styles.sectionHeaderRow}>
                                        <Text style={styles.fieldLabel}>
                                            Exercises ({draftItems.length})
                                        </Text>
                                        <Pressable
                                            style={styles.addExBtn}
                                            onPress={() =>
                                                setPickingExercises(true)
                                            }
                                        >
                                            <Ionicons
                                                name="add"
                                                size={16}
                                                color="#67C5AF"
                                            />
                                            <Text style={styles.addExBtnText}>
                                                Add Exercise
                                            </Text>
                                        </Pressable>
                                    </View>

                                    {draftItems.length === 0 ? (
                                        <View style={styles.emptyExBox}>
                                            <Text style={styles.emptyExText}>
                                                No exercises added yet. Tap "Add
                                                Exercise" to build this session.
                                            </Text>
                                        </View>
                                    ) : (
                                        draftItems.map((item, idx) => {
                                            const ex = exerciseById.get(
                                                item.exerciseId,
                                            );
                                            const exName =
                                                ex?.name ??
                                                `Exercise #${item.exerciseId}`;

                                            return (
                                                <View
                                                    key={item.key}
                                                    style={styles.draftCard}
                                                >
                                                    <View
                                                        style={
                                                            styles.draftCardTop
                                                        }
                                                    >
                                                        <Text
                                                            style={
                                                                styles.draftOrder
                                                            }
                                                        >
                                                            {idx + 1}.
                                                        </Text>
                                                        <Text
                                                            style={
                                                                styles.draftName
                                                            }
                                                            numberOfLines={1}
                                                        >
                                                            {exName}
                                                        </Text>

                                                        <View
                                                            style={
                                                                styles.draftControls
                                                            }
                                                        >
                                                            <Pressable
                                                                style={
                                                                    styles.miniIconBtn
                                                                }
                                                                onPress={() =>
                                                                    handleMoveItem(
                                                                        idx,
                                                                        -1,
                                                                    )
                                                                }
                                                                disabled={
                                                                    idx === 0
                                                                }
                                                            >
                                                                <Ionicons
                                                                    name="chevron-up"
                                                                    size={15}
                                                                    color={
                                                                        idx ===
                                                                        0
                                                                            ? '#334155'
                                                                            : '#94A3B8'
                                                                    }
                                                                />
                                                            </Pressable>

                                                            <Pressable
                                                                style={
                                                                    styles.miniIconBtn
                                                                }
                                                                onPress={() =>
                                                                    handleMoveItem(
                                                                        idx,
                                                                        1,
                                                                    )
                                                                }
                                                                disabled={
                                                                    idx ===
                                                                    draftItems.length -
                                                                    1
                                                                }
                                                            >
                                                                <Ionicons
                                                                    name="chevron-down"
                                                                    size={15}
                                                                    color={
                                                                        idx ===
                                                                        draftItems.length -
                                                                        1
                                                                            ? '#334155'
                                                                            : '#94A3B8'
                                                                    }
                                                                />
                                                            </Pressable>

                                                            <Pressable
                                                                style={
                                                                    styles.miniIconBtn
                                                                }
                                                                onPress={() =>
                                                                    handleRemoveItem(
                                                                        item.key,
                                                                    )
                                                                }
                                                            >
                                                                <Ionicons
                                                                    name="trash-outline"
                                                                    size={14}
                                                                    color="#F43F5E"
                                                                />
                                                            </Pressable>
                                                        </View>
                                                    </View>

                                                    <View
                                                        style={
                                                            styles.draftInputsRow
                                                        }
                                                    >
                                                        <View
                                                            style={
                                                                styles.draftCol
                                                            }
                                                        >
                                                            <Text
                                                                style={
                                                                    styles.miniLabel
                                                                }
                                                            >
                                                                Sets
                                                            </Text>
                                                            <TextInput
                                                                style={
                                                                    styles.miniInput
                                                                }
                                                                value={
                                                                    item.targetSets
                                                                }
                                                                onChangeText={(
                                                                    v,
                                                                ) =>
                                                                    handleUpdateItem(
                                                                        item.key,
                                                                        'targetSets',
                                                                        v,
                                                                    )
                                                                }
                                                                keyboardType="number-pad"
                                                                placeholder="3"
                                                                placeholderTextColor="#64748B"
                                                            />
                                                        </View>

                                                        <View
                                                            style={
                                                                styles.draftColWide
                                                            }
                                                        >
                                                            <Text
                                                                style={
                                                                    styles.miniLabel
                                                                }
                                                            >
                                                                Reps / Target
                                                            </Text>
                                                            <TextInput
                                                                style={
                                                                    styles.miniInput
                                                                }
                                                                value={
                                                                    item.targetReps
                                                                }
                                                                onChangeText={(
                                                                    v,
                                                                ) =>
                                                                    handleUpdateItem(
                                                                        item.key,
                                                                        'targetReps',
                                                                        v,
                                                                    )
                                                                }
                                                                placeholder="8-12"
                                                                placeholderTextColor="#64748B"
                                                            />
                                                        </View>

                                                        <View
                                                            style={
                                                                styles.draftCol
                                                            }
                                                        >
                                                            <Text
                                                                style={
                                                                    styles.miniLabel
                                                                }
                                                            >
                                                                Rest (s)
                                                            </Text>
                                                            <TextInput
                                                                style={
                                                                    styles.miniInput
                                                                }
                                                                value={
                                                                    item.restSeconds
                                                                }
                                                                onChangeText={(
                                                                    v,
                                                                ) =>
                                                                    handleUpdateItem(
                                                                        item.key,
                                                                        'restSeconds',
                                                                        v,
                                                                    )
                                                                }
                                                                keyboardType="number-pad"
                                                                placeholder="90"
                                                                placeholderTextColor="#64748B"
                                                            />
                                                        </View>
                                                    </View>
                                                </View>
                                            );
                                        })
                                    )}
                                </View>
                            )}
                        </ScrollView>

                        <Pressable
                            style={[
                                styles.saveButton,
                                saving && styles.buttonDisabled,
                            ]}
                            onPress={handleSave}
                            disabled={saving}
                        >
                            <Text style={styles.saveButtonText}>
                                {saving
                                    ? 'Saving...'
                                    : initialTemplate
                                        ? 'Update Template'
                                        : 'Save Template'}
                            </Text>
                        </Pressable>
                    </>
                )}
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0F172A',
        paddingHorizontal: 16,
        gap: 12,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    title: {
        color: '#F8FAFC',
        fontSize: 22,
        fontWeight: '800',
        letterSpacing: -0.4,
    },
    closeButton: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: '#1E293B',
        borderWidth: 1,
        borderColor: '#334155',
        alignItems: 'center',
        justifyContent: 'center',
    },
    formScroll: {
        gap: 14,
        paddingBottom: 16,
    },
    fieldGroup: {
        gap: 8,
    },
    fieldLabel: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 0.6,
        textTransform: 'uppercase',
    },
    input: {
        backgroundColor: '#1E293B',
        color: '#F8FAFC',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 12,
        paddingVertical: 11,
        fontSize: 15,
    },
    dayGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    dayChip: {
        backgroundColor: '#1E293B',
        borderRadius: 9,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 11,
        paddingVertical: 7,
    },
    dayChipActive: {
        backgroundColor: '#67C5AF22',
        borderColor: '#67C5AF',
    },
    dayChipText: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '700',
    },
    dayChipTextActive: {
        color: '#67C5AF',
    },
    conflictBanner: {
        backgroundColor: '#F59E0B1A',
        borderWidth: 1,
        borderColor: '#F59E0B66',
        borderRadius: 10,
        paddingHorizontal: 10,
        paddingVertical: 8,
    },
    conflictText: {
        color: '#FDE68A',
        fontSize: 12,
        fontWeight: '600',
        lineHeight: 17,
    },
    restToggleCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#1E293B',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 12,
        gap: 12,
    },
    restToggleTitle: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: '700',
    },
    restToggleSub: {
        color: '#94A3B8',
        fontSize: 12,
        marginTop: 2,
    },
    sectionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    addExBtn: {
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
    addExBtnText: {
        color: '#67C5AF',
        fontSize: 12,
        fontWeight: '800',
    },
    emptyExBox: {
        backgroundColor: '#1E293B88',
        borderRadius: 12,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: '#334155',
        padding: 16,
    },
    emptyExText: {
        color: '#94A3B8',
        fontSize: 13,
        textAlign: 'center',
    },
    draftCard: {
        backgroundColor: '#1E293B',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 11,
        gap: 10,
    },
    draftCardTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    draftOrder: {
        color: '#67C5AF',
        fontSize: 13,
        fontWeight: '800',
    },
    draftName: {
        flex: 1,
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: '700',
    },
    draftControls: {
        flexDirection: 'row',
        gap: 4,
    },
    miniIconBtn: {
        width: 28,
        height: 28,
        borderRadius: 7,
        backgroundColor: '#0F172A',
        alignItems: 'center',
        justifyContent: 'center',
    },
    draftInputsRow: {
        flexDirection: 'row',
        gap: 8,
    },
    draftCol: {
        flex: 1,
        gap: 4,
    },
    draftColWide: {
        flex: 1.4,
        gap: 4,
    },
    miniLabel: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '600',
    },
    miniInput: {
        backgroundColor: '#0F172A',
        color: '#F8FAFC',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 9,
        paddingVertical: 7,
        fontSize: 13,
    },
    saveButton: {
        backgroundColor: '#67C5AF',
        borderRadius: 12,
        paddingVertical: 13,
        alignItems: 'center',
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    saveButtonText: {
        color: '#0F172A',
        fontSize: 15,
        fontWeight: '800',
    },
});