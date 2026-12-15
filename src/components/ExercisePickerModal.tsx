import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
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
    MuscleGroup,
    RankResult,
    WeightUnit,
} from '../types';
import { formatDuration, formatWeight } from '../utils/units';

interface ExercisePickerModalProps {
    visible: boolean;
    exercises: Exercise[];
    selectedSlug: string;
    exerciseRanks: Record<string, RankResult>;
    bestDurationByExercise: Record<string, number>;
    unit: WeightUnit;
    onSelect: (exercise: Exercise) => void;
    onClose: () => void;
}

export function ExercisePickerModal({
                                        visible,
                                        exercises,
                                        selectedSlug,
                                        exerciseRanks,
                                        bestDurationByExercise,
                                        unit,
                                        onSelect,
                                        onClose,
                                    }: ExercisePickerModalProps) {
    const insets = useSafeAreaInsets();
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'all'>('all');
    const [selectedTags, setSelectedTags] = useState<ExerciseTag[]>([]);

    const toggleTag = (tag: ExerciseTag) => {
        setSelectedTags((prev) =>
            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
        );
    };

    const clearFilters = () => {
        setSearchQuery('');
        setSelectedMuscle('all');
        setSelectedTags([]);
    };

    const hasActiveFilters =
        searchQuery.trim().length > 0 ||
        selectedMuscle !== 'all' ||
        selectedTags.length > 0;

    const filteredExercises = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return exercises.filter((ex) => {
            if (selectedMuscle !== 'all' && ex.muscleGroup !== selectedMuscle) {
                return false;
            }

            if (selectedTags.length > 0) {
                for (const tag of selectedTags) {
                    if (!ex.tags.includes(tag)) {
                        return false;
                    }
                }
            }

            if (query.length > 0) {
                const nameMatch = ex.name.toLowerCase().includes(query);
                const muscleMatch = MUSCLE_GROUP_LABELS[ex.muscleGroup]
                    .toLowerCase()
                    .includes(query);
                const tagMatch = ex.tags.some((t) =>
                    EXERCISE_TAG_LABELS[t].toLowerCase().includes(query),
                );
                if (!nameMatch && !muscleMatch && !tagMatch) {
                    return false;
                }
            }

            return true;
        });
    }, [exercises, searchQuery, selectedMuscle, selectedTags]);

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
                        <Text style={styles.title}>Select Exercise</Text>
                        <Text style={styles.subtitle}>
                            {filteredExercises.length} of {exercises.length} exercises
                        </Text>
                    </View>

                    <Pressable style={styles.closeButton} onPress={onClose} hitSlop={8}>
                        <Ionicons name="close" size={20} color="#CBD5E1" />
                    </Pressable>
                </View>

                {/* Search Box */}
                <View style={styles.searchRow}>
                    <Ionicons name="search" size={18} color="#64748B" />
                    <TextInput
                        style={styles.searchInput}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        placeholder="Search bench, pull-up, cardio..."
                        placeholderTextColor="#64748B"
                        autoCorrect={false}
                        returnKeyType="search"
                    />
                    {searchQuery.length > 0 && (
                        <Pressable onPress={() => setSearchQuery('')} hitSlop={6}>
                            <Ionicons name="close-circle" size={18} color="#64748B" />
                        </Pressable>
                    )}
                </View>

                {/* Muscle Group Filter Strip */}
                <View>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.filterStrip}
                    >
                        <Pressable
                            style={[
                                styles.muscleChip,
                                selectedMuscle === 'all' && styles.muscleChipActive,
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
                            const isActive = selectedMuscle === group;
                            return (
                                <Pressable
                                    key={group}
                                    style={[
                                        styles.muscleChip,
                                        isActive && styles.muscleChipActive,
                                    ]}
                                    onPress={() => setSelectedMuscle(group)}
                                >
                                    <Text
                                        style={[
                                            styles.muscleChipText,
                                            isActive && styles.muscleChipTextActive,
                                        ]}
                                    >
                                        {MUSCLE_GROUP_LABELS[group]}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </ScrollView>
                </View>

                {/* Multi-select Tag Filter Strip */}
                <View style={styles.tagSection}>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.filterStrip}
                    >
                        {ALL_EXERCISE_TAGS.map((tag) => {
                            const isActive = selectedTags.includes(tag);
                            return (
                                <Pressable
                                    key={tag}
                                    style={[
                                        styles.tagChip,
                                        isActive && styles.tagChipActive,
                                    ]}
                                    onPress={() => toggleTag(tag)}
                                >
                                    <Text
                                        style={[
                                            styles.tagChipText,
                                            isActive && styles.tagChipTextActive,
                                        ]}
                                    >
                                        #{EXERCISE_TAG_LABELS[tag]}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </ScrollView>

                    {hasActiveFilters && (
                        <Pressable style={styles.clearRow} onPress={clearFilters}>
                            <Text style={styles.clearText}>Reset filters</Text>
                        </Pressable>
                    )}
                </View>

                {/* Exercise List */}
                <FlatList
                    data={filteredExercises}
                    keyExtractor={(item) => String(item.id)}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.listContent}
                    ListEmptyComponent={
                        <View style={styles.emptyBox}>
                            <Text style={styles.emptyTitle}>No matching exercises</Text>
                            <Text style={styles.emptySubtitle}>
                                Try clearing a tag filter or searching a different name.
                            </Text>
                            <Pressable
                                style={styles.emptyResetBtn}
                                onPress={clearFilters}
                            >
                                <Text style={styles.emptyResetText}>Clear Filters</Text>
                            </Pressable>
                        </View>
                    }
                    renderItem={({ item }) => {
                        const isSelected = item.slug === selectedSlug;
                        const isDuration = item.trackingMode === 'duration';
                        const rank = exerciseRanks[item.slug];
                        const bestSecs = bestDurationByExercise[item.slug] ?? 0;

                        return (
                            <Pressable
                                style={[
                                    styles.itemCard,
                                    isSelected && styles.itemCardSelected,
                                ]}
                                onPress={() => {
                                    onSelect(item);
                                    onClose();
                                }}
                            >
                                <View style={styles.itemTopRow}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.itemName}>{item.name}</Text>
                                        <Text style={styles.itemMeta}>
                                            {MUSCLE_GROUP_LABELS[item.muscleGroup]} ·{' '}
                                            {isDuration
                                                ? 'Duration'
                                                : LOAD_TYPE_LABELS[item.loadType]}
                                        </Text>
                                    </View>

                                    {isDuration ? (
                                        <View style={styles.durationPill}>
                                            <Ionicons
                                                name="time-outline"
                                                size={12}
                                                color="#60A5FA"
                                            />
                                            <Text style={styles.durationPillText}>
                                                {bestSecs > 0
                                                    ? `PR ${formatDuration(bestSecs)}`
                                                    : 'Timed'}
                                            </Text>
                                        </View>
                                    ) : rank && rank.estimated1RmKg > 0 ? (
                                        <View
                                            style={[
                                                styles.rankPill,
                                                {
                                                    backgroundColor: `${rank.tier.color}22`,
                                                    borderColor: rank.tier.color,
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.rankPillText,
                                                    { color: rank.tier.color },
                                                ]}
                                            >
                                                {item.rankSlot
                                                    ? rank.tier.name
                                                    : formatWeight(
                                                        rank.estimated1RmKg,
                                                        unit,
                                                    )}
                                            </Text>
                                        </View>
                                    ) : item.rankSlot ? (
                                        <View style={styles.rankedTag}>
                                            <Text style={styles.rankedTagText}>Ranked</Text>
                                        </View>
                                    ) : null}
                                </View>

                                {item.tags.length > 0 && (
                                    <View style={styles.itemTagsRow}>
                                        {item.tags.map((t) => (
                                            <View key={t} style={styles.miniTag}>
                                                <Text style={styles.miniTagText}>
                                                    {EXERCISE_TAG_LABELS[t]}
                                                </Text>
                                            </View>
                                        ))}
                                    </View>
                                )}
                            </Pressable>
                        );
                    }}
                />
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0F172A',
        paddingHorizontal: 16,
        gap: 10,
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
    filterStrip: {
        gap: 6,
        paddingVertical: 2,
    },
    muscleChip: {
        backgroundColor: '#1E293B',
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 12,
        paddingVertical: 7,
    },
    muscleChipActive: {
        backgroundColor: '#67C5AF22',
        borderColor: '#67C5AF',
    },
    muscleChipText: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
    },
    muscleChipTextActive: {
        color: '#67C5AF',
    },
    tagSection: {
        gap: 6,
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
    clearRow: {
        alignSelf: 'flex-end',
    },
    clearText: {
        color: '#67C5AF',
        fontSize: 12,
        fontWeight: '700',
    },
    listContent: {
        gap: 8,
        paddingTop: 2,
        paddingBottom: 20,
    },
    itemCard: {
        backgroundColor: '#1E293B',
        borderRadius: 13,
        padding: 12,
        borderWidth: 1,
        borderColor: '#334155',
        gap: 8,
    },
    itemCardSelected: {
        borderColor: '#67C5AF',
        backgroundColor: '#162835',
    },
    itemTopRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 10,
    },
    itemName: {
        color: '#F8FAFC',
        fontSize: 15,
        fontWeight: '800',
    },
    itemMeta: {
        color: '#94A3B8',
        fontSize: 12,
        marginTop: 2,
    },
    rankPill: {
        borderWidth: 1,
        borderRadius: 999,
        paddingHorizontal: 9,
        paddingVertical: 3,
    },
    rankPillText: {
        fontSize: 11,
        fontWeight: '800',
    },
    rankedTag: {
        backgroundColor: '#0F172A',
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 8,
        paddingVertical: 3,
    },
    rankedTagText: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: '700',
    },
    durationPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: '#60A5FA1A',
        borderWidth: 1,
        borderColor: '#60A5FA66',
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 3,
    },
    durationPillText: {
        color: '#60A5FA',
        fontSize: 11,
        fontWeight: '700',
    },
    itemTagsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 5,
    },
    miniTag: {
        backgroundColor: '#0F172A',
        borderRadius: 6,
        paddingHorizontal: 7,
        paddingVertical: 2,
    },
    miniTagText: {
        color: '#64748B',
        fontSize: 10,
        fontWeight: '700',
    },
    emptyBox: {
        backgroundColor: '#1E293B',
        borderRadius: 14,
        padding: 20,
        borderWidth: 1,
        borderColor: '#334155',
        alignItems: 'center',
        gap: 8,
        marginTop: 8,
    },
    emptyTitle: {
        color: '#F8FAFC',
        fontSize: 15,
        fontWeight: '800',
    },
    emptySubtitle: {
        color: '#94A3B8',
        fontSize: 13,
        textAlign: 'center',
    },
    emptyResetBtn: {
        backgroundColor: '#67C5AF22',
        borderWidth: 1,
        borderColor: '#67C5AF66',
        borderRadius: 8,
        paddingHorizontal: 14,
        paddingVertical: 7,
        marginTop: 4,
    },
    emptyResetText: {
        color: '#67C5AF',
        fontSize: 12,
        fontWeight: '800',
    },
});