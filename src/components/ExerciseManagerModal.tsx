import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
    Alert,
    FlatList,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    ALL_EXERCISE_TAGS,
    ALL_MUSCLE_GROUPS,
    EXERCISE_TAG_LABELS,
    LOAD_TYPE_LABELS,
    MUSCLE_GROUP_LABELS,
} from '../data/rankStandards';
import {
    Exercise,
    ExerciseTag,
    LoadType,
    MuscleGroup,
    TrackingMode,
} from '../types';

type ManagerTab = 'create' | 'manage';
type ManageFilter = 'all' | 'custom' | 'archived';

const LOAD_TYPES: LoadType[] = [
    'barbell',
    'dumbbell_single',
    'bodyweight_plus',
    'machine',
];

interface ExerciseManagerModalProps {
    visible: boolean;
    allExercises: Exercise[];
    onCreateExercise: (input: {
        name: string;
        muscleGroup: MuscleGroup;
        loadType: LoadType;
        trackingMode: TrackingMode;
        tags: ExerciseTag[];
    }) => Promise<Exercise>;
    onToggleArchive: (id: number, archived: boolean) => Promise<void>;
    onClose: () => void;
}

export function ExerciseManagerModal({
                                         visible,
                                         allExercises,
                                         onCreateExercise,
                                         onToggleArchive,
                                         onClose,
                                     }: ExerciseManagerModalProps) {
    const insets = useSafeAreaInsets();
    const [tab, setTab] = useState<ManagerTab>('create');

    // Create form state
    const [name, setName] = useState('');
    const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>('chest');
    const [trackingMode, setTrackingMode] =
        useState<TrackingMode>('weight_reps');
    const [loadType, setLoadType] = useState<LoadType>('barbell');
    const [tags, setTags] = useState<ExerciseTag[]>([]);
    const [creating, setCreating] = useState(false);

    // Manage/Archive state
    const [searchQuery, setSearchQuery] = useState('');
    const [manageFilter, setManageFilter] = useState<ManageFilter>('all');

    const toggleTag = (tag: ExerciseTag) => {
        setTags((prev) =>
            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
        );
    };

    const handleCreate = async () => {
        if (creating) return;
        const trimmed = name.trim();
        if (!trimmed) {
            Alert.alert('Missing Name', 'Enter a name for your custom exercise.');
            return;
        }

        setCreating(true);
        try {
            const effectiveLoadType: LoadType =
                trackingMode === 'duration' ? 'bodyweight_plus' : loadType;
            await onCreateExercise({
                name: trimmed,
                muscleGroup,
                loadType: effectiveLoadType,
                trackingMode,
                tags,
            });
            setName('');
            setTags([]);
            Alert.alert(
                'Exercise Created',
                `"${trimmed}" is now available in your Log and Template pickers.`,
            );
            setTab('manage');
            setManageFilter('custom');
        } catch (err) {
            Alert.alert('Create Failed', String(err));
        } finally {
            setCreating(false);
        }
    };

    const customCount = useMemo(
        () => allExercises.filter((e) => e.isCustom).length,
        [allExercises],
    );
    const archivedCount = useMemo(
        () => allExercises.filter((e) => e.isArchived).length,
        [allExercises],
    );

    const filteredManageList = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return allExercises.filter((ex) => {
            if (manageFilter === 'custom' && !ex.isCustom) return false;
            if (manageFilter === 'archived' && !ex.isArchived) return false;
            if (q.length > 0) {
                const matchName = ex.name.toLowerCase().includes(q);
                const matchMuscle = MUSCLE_GROUP_LABELS[ex.muscleGroup]
                    .toLowerCase()
                    .includes(q);
                if (!matchName && !matchMuscle) return false;
            }
            return true;
        });
    }, [allExercises, manageFilter, searchQuery]);

    const handleArchivePress = async (ex: Exercise) => {
        try {
            await onToggleArchive(ex.id, !ex.isArchived);
        } catch (err) {
            Alert.alert('Action Failed', String(err));
        }
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            onRequestClose={onClose}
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
                {/* Header */}
                <View style={styles.header}>
                    <View>
                        <Text style={styles.title}>Exercise Manager</Text>
                        <Text style={styles.subtitle}>
                            {allExercises.length} total · {customCount} custom ·{' '}
                            {archivedCount} archived
                        </Text>
                    </View>

                    <Pressable
                        style={styles.closeButton}
                        onPress={onClose}
                        hitSlop={8}
                    >
                        <Ionicons name="close" size={20} color="#CBD5E1" />
                    </Pressable>
                </View>

                {/* Create | Manage Segmented Control */}
                <View style={styles.segmented}>
                    <Pressable
                        style={[
                            styles.segmentBtn,
                            tab === 'create' && styles.segmentBtnActive,
                        ]}
                        onPress={() => setTab('create')}
                    >
                        <Text
                            style={[
                                styles.segmentText,
                                tab === 'create' && styles.segmentTextActive,
                            ]}
                        >
                            Create Custom
                        </Text>
                    </Pressable>

                    <Pressable
                        style={[
                            styles.segmentBtn,
                            tab === 'manage' && styles.segmentBtnActive,
                        ]}
                        onPress={() => setTab('manage')}
                    >
                        <Text
                            style={[
                                styles.segmentText,
                                tab === 'manage' && styles.segmentTextActive,
                            ]}
                        >
                            Archive ({archivedCount})
                        </Text>
                    </Pressable>
                </View>

                {tab === 'create' ? (
                    <ScrollView
                        contentContainerStyle={styles.formScroll}
                        keyboardShouldPersistTaps="handled"
                    >
                        <View style={styles.fieldGroup}>
                            <Text style={styles.fieldLabel}>Exercise Name</Text>
                            <TextInput
                                style={styles.input}
                                value={name}
                                onChangeText={setName}
                                placeholder="e.g. Zercher Squat, Farmer's Walk"
                                placeholderTextColor="#64748B"
                            />
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.fieldLabel}>Muscle Group</Text>
                            <View style={styles.chipWrap}>
                                {ALL_MUSCLE_GROUPS.map((group) => {
                                    const active = muscleGroup === group;
                                    return (
                                        <Pressable
                                            key={group}
                                            style={[
                                                styles.chip,
                                                active && styles.chipActive,
                                            ]}
                                            onPress={() =>
                                                setMuscleGroup(group)
                                            }
                                        >
                                            <Text
                                                style={[
                                                    styles.chipText,
                                                    active &&
                                                    styles.chipTextActive,
                                                ]}
                                            >
                                                {MUSCLE_GROUP_LABELS[group]}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.fieldLabel}>Tracking Mode</Text>
                            <View style={styles.modeRow}>
                                <Pressable
                                    style={[
                                        styles.modeBtn,
                                        trackingMode === 'weight_reps' &&
                                        styles.modeBtnActive,
                                    ]}
                                    onPress={() =>
                                        setTrackingMode('weight_reps')
                                    }
                                >
                                    <Text
                                        style={[
                                            styles.modeBtnText,
                                            trackingMode === 'weight_reps' &&
                                            styles.modeBtnTextActive,
                                        ]}
                                    >
                                        Weight × Reps
                                    </Text>
                                </Pressable>

                                <Pressable
                                    style={[
                                        styles.modeBtn,
                                        trackingMode === 'duration' &&
                                        styles.modeBtnActive,
                                    ]}
                                    onPress={() => setTrackingMode('duration')}
                                >
                                    <Text
                                        style={[
                                            styles.modeBtnText,
                                            trackingMode === 'duration' &&
                                            styles.modeBtnTextActive,
                                        ]}
                                    >
                                        Duration (Timed)
                                    </Text>
                                </Pressable>
                            </View>
                        </View>

                        {trackingMode === 'weight_reps' && (
                            <View style={styles.fieldGroup}>
                                <Text style={styles.fieldLabel}>Load Type</Text>
                                <View style={styles.chipWrap}>
                                    {LOAD_TYPES.map((lt) => {
                                        const active = loadType === lt;
                                        return (
                                            <Pressable
                                                key={lt}
                                                style={[
                                                    styles.chip,
                                                    active && styles.chipActive,
                                                ]}
                                                onPress={() => setLoadType(lt)}
                                            >
                                                <Text
                                                    style={[
                                                        styles.chipText,
                                                        active &&
                                                        styles.chipTextActive,
                                                    ]}
                                                >
                                                    {LOAD_TYPE_LABELS[lt]}
                                                </Text>
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            </View>
                        )}

                        <View style={styles.fieldGroup}>
                            <Text style={styles.fieldLabel}>
                                Tags (Optional)
                            </Text>
                            <View style={styles.chipWrap}>
                                {ALL_EXERCISE_TAGS.map((tag) => {
                                    const active = tags.includes(tag);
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
                            </View>
                        </View>

                        <Text style={styles.noteText}>
                            Custom exercises track full PR & volume history
                            without affecting the 5 core ranked movement
                            patterns.
                        </Text>

                        <Pressable
                            style={[
                                styles.primaryBtn,
                                creating && styles.buttonDisabled,
                            ]}
                            onPress={handleCreate}
                            disabled={creating}
                        >
                            <Text style={styles.primaryBtnText}>
                                {creating ? 'Creating...' : 'Create Exercise'}
                            </Text>
                        </Pressable>
                    </ScrollView>
                ) : (
                    <>
                        <Text style={styles.archiveNote}>
                            Archiving hides an exercise from Log & Template
                            pickers while keeping all past sets and PRs intact.
                        </Text>

                        <View style={styles.searchRow}>
                            <Ionicons name="search" size={16} color="#64748B" />
                            <TextInput
                                style={styles.searchInput}
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                placeholder="Search library..."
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

                        <View style={styles.filterRow}>
                            {(
                                [
                                    { id: 'all', label: 'All' },
                                    {
                                        id: 'custom',
                                        label: `Custom (${customCount})`,
                                    },
                                    {
                                        id: 'archived',
                                        label: `Archived (${archivedCount})`,
                                    },
                                ] as const
                            ).map((opt) => {
                                const active = manageFilter === opt.id;
                                return (
                                    <Pressable
                                        key={opt.id}
                                        style={[
                                            styles.chip,
                                            active && styles.chipActive,
                                        ]}
                                        onPress={() => setManageFilter(opt.id)}
                                    >
                                        <Text
                                            style={[
                                                styles.chipText,
                                                active && styles.chipTextActive,
                                            ]}
                                        >
                                            {opt.label}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <FlatList
                            data={filteredManageList}
                            keyExtractor={(item) => String(item.id)}
                            keyboardShouldPersistTaps="handled"
                            contentContainerStyle={styles.manageList}
                            ListEmptyComponent={
                                <View style={styles.emptyBox}>
                                    <Text style={styles.emptyText}>
                                        No exercises match this filter.
                                    </Text>
                                </View>
                            }
                            renderItem={({ item }) => (
                                <View
                                    style={[
                                        styles.manageRow,
                                        item.isArchived &&
                                        styles.manageRowArchived,
                                    ]}
                                >
                                    <View style={{ flex: 1 }}>
                                        <View style={styles.nameRow}>
                                            <Text
                                                style={[
                                                    styles.manageName,
                                                    item.isArchived &&
                                                    styles.archivedName,
                                                ]}
                                                numberOfLines={1}
                                            >
                                                {item.name}
                                            </Text>
                                            {item.isCustom && (
                                                <View style={styles.customPill}>
                                                    <Text
                                                        style={
                                                            styles.customPillText
                                                        }
                                                    >
                                                        CUSTOM
                                                    </Text>
                                                </View>
                                            )}
                                        </View>
                                        <Text style={styles.manageMeta}>
                                            {
                                                MUSCLE_GROUP_LABELS[
                                                    item.muscleGroup
                                                    ]
                                            }{' '}
                                            ·{' '}
                                            {item.trackingMode === 'duration'
                                                ? 'Duration'
                                                : LOAD_TYPE_LABELS[
                                                    item.loadType
                                                    ]}
                                        </Text>
                                    </View>

                                    <Pressable
                                        style={[
                                            styles.archiveBtn,
                                            item.isArchived &&
                                            styles.restoreBtn,
                                        ]}
                                        onPress={() => handleArchivePress(item)}
                                    >
                                        <Text
                                            style={[
                                                styles.archiveBtnText,
                                                item.isArchived &&
                                                styles.restoreBtnText,
                                            ]}
                                        >
                                            {item.isArchived
                                                ? 'Restore'
                                                : 'Archive'}
                                        </Text>
                                    </Pressable>
                                </View>
                            )}
                        />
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
    segmented: {
        flexDirection: 'row',
        backgroundColor: '#1E293B',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 4,
        gap: 4,
    },
    segmentBtn: {
        flex: 1,
        paddingVertical: 8,
        borderRadius: 9,
        alignItems: 'center',
    },
    segmentBtnActive: {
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
    formScroll: {
        gap: 14,
        paddingBottom: 20,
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
    chipWrap: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 7,
    },
    chip: {
        backgroundColor: '#1E293B',
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 12,
        paddingVertical: 7,
    },
    chipActive: {
        backgroundColor: '#67C5AF22',
        borderColor: '#67C5AF',
    },
    chipText: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
    },
    chipTextActive: {
        color: '#67C5AF',
    },
    modeRow: {
        flexDirection: 'row',
        gap: 8,
    },
    modeBtn: {
        flex: 1,
        backgroundColor: '#1E293B',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        paddingVertical: 11,
        alignItems: 'center',
    },
    modeBtnActive: {
        backgroundColor: '#67C5AF22',
        borderColor: '#67C5AF',
    },
    modeBtnText: {
        color: '#94A3B8',
        fontSize: 13,
        fontWeight: '700',
    },
    modeBtnTextActive: {
        color: '#67C5AF',
    },
    tagChip: {
        backgroundColor: '#0F172A',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 10,
        paddingVertical: 5,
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
    noteText: {
        color: '#64748B',
        fontSize: 12,
        lineHeight: 17,
    },
    primaryBtn: {
        backgroundColor: '#67C5AF',
        borderRadius: 12,
        paddingVertical: 13,
        alignItems: 'center',
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    primaryBtnText: {
        color: '#0F172A',
        fontSize: 15,
        fontWeight: '800',
    },
    archiveNote: {
        color: '#94A3B8',
        fontSize: 12,
        lineHeight: 17,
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
        fontSize: 14,
        paddingVertical: 10,
    },
    filterRow: {
        flexDirection: 'row',
        gap: 7,
    },
    manageList: {
        gap: 8,
        paddingBottom: 20,
    },
    manageRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#1E293B',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 12,
        gap: 10,
    },
    manageRowArchived: {
        opacity: 0.72,
    },
    nameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    manageName: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: '700',
        flexShrink: 1,
    },
    archivedName: {
        color: '#94A3B8',
        textDecorationLine: 'line-through',
    },
    customPill: {
        backgroundColor: '#60A5FA22',
        borderWidth: 1,
        borderColor: '#60A5FA66',
        borderRadius: 6,
        paddingHorizontal: 6,
        paddingVertical: 1,
    },
    customPillText: {
        color: '#60A5FA',
        fontSize: 9,
        fontWeight: '800',
    },
    manageMeta: {
        color: '#94A3B8',
        fontSize: 12,
        marginTop: 2,
    },
    archiveBtn: {
        backgroundColor: '#0F172A',
        borderWidth: 1,
        borderColor: '#334155',
        borderRadius: 8,
        paddingHorizontal: 11,
        paddingVertical: 7,
    },
    restoreBtn: {
        backgroundColor: '#67C5AF22',
        borderColor: '#67C5AF66',
    },
    archiveBtnText: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '700',
    },
    restoreBtnText: {
        color: '#67C5AF',
    },
    emptyBox: {
        padding: 20,
        alignItems: 'center',
    },
    emptyText: {
        color: '#64748B',
        fontSize: 13,
    },
});