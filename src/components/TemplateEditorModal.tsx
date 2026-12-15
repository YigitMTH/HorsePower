import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
    Alert,
    FlatList,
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
import {
    ALL_MUSCLE_GROUPS,
    MUSCLE_GROUP_LABELS,
} from '../data/rankStandards';
import { SaveWorkoutTemplateParams } from '../db/repositories';
import {
    Exercise,
    MuscleGroup,
    WorkoutTemplateWithExercises,
} from '../types';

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

    const [name, setName] = useState('');
    const [dayOfWeek, setDayOfWeek] = useState<number | null>(null);
    const [isRestDay, setIsRestDay] = useState(false);
    const [draftItems, setDraftItems] = useState<DraftTemplateExercise[]>([]);
    const [saving, setSaving] = useState(false);

    // Inline exercise picker state (avoids stacked Android Modal quirks)
    const [pickingExercises, setPickingExercises] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'all'>(
        'all',
    );

    const exerciseById = useMemo(() => {
        const map = new Map<number, Exercise>();
        for (const ex of allExercises) {
            map.set(ex.id, ex);
        }
        return map;
    }, [allExercises]);

    useEffect(() => {
        if (!visible) return;

        setPickingExercises(false);
        setSearchQuery('');
        setSelectedMuscle('all');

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

    const filteredPickerExercises = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return activeExercises.filter((ex) => {
            if (selectedMuscle !== 'all' && ex.muscleGroup !== selectedMuscle) {
                return false;
            }
            if (q.length > 0) {
                const matchName = ex.name.toLowerCase().includes(q);
                const matchMuscle = MUSCLE_GROUP_LABELS[ex.muscleGroup]
                    .toLowerCase()
                    .includes(q);
                if (!matchName && !matchMuscle) return false;
            }
            return true;
        });
    }, [activeExercises, searchQuery, selectedMuscle]);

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

    const handleSave = async () => {
        if (saving) return;

        const trimmedName = name.trim();
        if (!trimmedName) {
            Alert.alert('Missing Name', 'Give this template a name (e.g. Push Day).');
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

        setSaving(true);
        try {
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
                    <>
                        {/* Inline Exercise Picker View */}
                        <View style={styles.header}>
                            <View>
                                <Text style={styles.title}>Add Exercises</Text>
                                <Text style={styles.subtitle}>
                                    Tap to append ({draftItems.length} in template)
                                </Text>
                            </View>

                            <Pressable
                                style={styles.doneButton}
                                onPress={() => setPickingExercises(false)}
                            >
                                <Text style={styles.doneButtonText}>Done</Text>
                            </Pressable>
                        </View>

                        <View style={styles.searchRow}>
                            <Ionicons name="search" size={18} color="#64748B" />
                            <TextInput
                                style={styles.searchInput}
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                placeholder="Search exercises..."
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
                                        size={18}
                                        color="#64748B"
                                    />
                                </Pressable>
                            )}
                        </View>

                        <View>
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.chipStrip}
                            >
                                <Pressable
                                    style={[
                                        styles.filterChip,
                                        selectedMuscle === 'all' &&
                                        styles.filterChipActive,
                                    ]}
                                    onPress={() => setSelectedMuscle('all')}
                                >
                                    <Text
                                        style={[
                                            styles.filterChipText,
                                            selectedMuscle === 'all' &&
                                            styles.filterChipTextActive,
                                        ]}
                                    >
                                        All
                                    </Text>
                                </Pressable>

                                {ALL_MUSCLE_GROUPS.map((group) => {
                                    const active = selectedMuscle === group;
                                    return (
                                        <Pressable
                                            key={group}
                                            style={[
                                                styles.filterChip,
                                                active &&
                                                styles.filterChipActive,
                                            ]}
                                            onPress={() =>
                                                setSelectedMuscle(group)
                                            }
                                        >
                                            <Text
                                                style={[
                                                    styles.filterChipText,
                                                    active &&
                                                    styles.filterChipTextActive,
                                                ]}
                                            >
                                                {MUSCLE_GROUP_LABELS[group]}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </ScrollView>
                        </View>

                        <FlatList
                            data={filteredPickerExercises}
                            keyExtractor={(item) => String(item.id)}
                            keyboardShouldPersistTaps="handled"
                            contentContainerStyle={styles.pickerList}
                            renderItem={({ item }) => {
                                const addedCount = draftItems.filter(
                                    (d) => d.exerciseId === item.id,
                                ).length;

                                return (
                                    <Pressable
                                        style={[
                                            styles.pickerRow,
                                            addedCount > 0 &&
                                            styles.pickerRowAdded,
                                        ]}
                                        onPress={() => handleAddExercise(item)}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.pickerName}>
                                                {item.name}
                                            </Text>
                                            <Text style={styles.pickerMeta}>
                                                {
                                                    MUSCLE_GROUP_LABELS[
                                                        item.muscleGroup
                                                        ]
                                                }{' '}
                                                ·{' '}
                                                {item.trackingMode ===
                                                'duration'
                                                    ? 'Duration'
                                                    : 'Strength'}
                                            </Text>
                                        </View>

                                        <View style={styles.addBadge}>
                                            <Ionicons
                                                name="add"
                                                size={16}
                                                color="#67C5AF"
                                            />
                                            {addedCount > 0 && (
                                                <Text
                                                    style={styles.addBadgeCount}
                                                >
                                                    {addedCount}
                                                </Text>
                                            )}
                                        </View>
                                    </Pressable>
                                );
                            }}
                        />
                    </>
                ) : (
                    <>
                        {/* Main Template Editor Form */}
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
                            {/* Name */}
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

                            {/* Day of Week */}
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
                            </View>

                            {/* Rest Day Toggle */}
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

                            {/* Exercises Section */}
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
    subtitle: {
        color: '#94A3B8',
        fontSize: 12,
        marginTop: 2,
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
    doneButton: {
        backgroundColor: '#67C5AF',
        borderRadius: 10,
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    doneButtonText: {
        color: '#0F172A',
        fontSize: 13,
        fontWeight: '800',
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
    searchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#1E293B',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 12,
        gap: 8,
    },
    searchInput: {
        flex: 1,
        color: '#F8FAFC',
        fontSize: 15,
        paddingVertical: 10,
    },
    chipStrip: {
        gap: 6,
        paddingVertical: 2,
    },
    filterChip: {
        backgroundColor: '#1E293B',
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 12,
        paddingVertical: 6,
    },
    filterChipActive: {
        backgroundColor: '#67C5AF22',
        borderColor: '#67C5AF',
    },
    filterChipText: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
    },
    filterChipTextActive: {
        color: '#67C5AF',
    },
    pickerList: {
        gap: 8,
        paddingBottom: 16,
    },
    pickerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#1E293B',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 12,
        gap: 10,
    },
    pickerRowAdded: {
        borderColor: '#67C5AF88',
    },
    pickerName: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: '700',
    },
    pickerMeta: {
        color: '#94A3B8',
        fontSize: 12,
        marginTop: 2,
    },
    addBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: '#67C5AF22',
        borderWidth: 1,
        borderColor: '#67C5AF66',
        borderRadius: 8,
        paddingHorizontal: 8,
        paddingVertical: 5,
    },
    addBadgeCount: {
        color: '#67C5AF',
        fontSize: 12,
        fontWeight: '800',
    },
});