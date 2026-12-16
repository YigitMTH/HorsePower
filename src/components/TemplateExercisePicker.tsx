import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
    FlatList,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import {
    ALL_MUSCLE_GROUPS,
    MUSCLE_GROUP_LABELS,
} from '../data/rankStandards';
import { Exercise, MuscleGroup } from '../types';

interface TemplateExercisePickerProps {
    activeExercises: Exercise[];
    addedCounts: Record<number, number>;
    totalDraftCount: number;
    onAddExercise: (exercise: Exercise) => void;
    onDone: () => void;
}

export function TemplateExercisePicker({
                                           activeExercises,
                                           addedCounts,
                                           totalDraftCount,
                                           onAddExercise,
                                           onDone,
                                       }: TemplateExercisePickerProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'all'>(
        'all',
    );

    const filteredExercises = useMemo(() => {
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

    return (
        <>
            <View style={styles.header}>
                <View>
                    <Text style={styles.title}>Add Exercises</Text>
                    <Text style={styles.subtitle}>
                        Tap to append ({totalDraftCount} in template)
                    </Text>
                </View>

                <Pressable style={styles.doneButton} onPress={onDone}>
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
                    <Pressable onPress={() => setSearchQuery('')} hitSlop={6}>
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
                            selectedMuscle === 'all' && styles.filterChipActive,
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
                                    active && styles.filterChipActive,
                                ]}
                                onPress={() => setSelectedMuscle(group)}
                            >
                                <Text
                                    style={[
                                        styles.filterChipText,
                                        active && styles.filterChipTextActive,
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
                data={filteredExercises}
                keyExtractor={(item) => String(item.id)}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.pickerList}
                renderItem={({ item }) => {
                    const addedCount = addedCounts[item.id] ?? 0;

                    return (
                        <Pressable
                            style={[
                                styles.pickerRow,
                                addedCount > 0 && styles.pickerRowAdded,
                            ]}
                            onPress={() => onAddExercise(item)}
                        >
                            <View style={{ flex: 1 }}>
                                <Text style={styles.pickerName}>
                                    {item.name}
                                </Text>
                                <Text style={styles.pickerMeta}>
                                    {MUSCLE_GROUP_LABELS[item.muscleGroup]} ·{' '}
                                    {item.trackingMode === 'duration'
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
                                    <Text style={styles.addBadgeCount}>
                                        {addedCount}
                                    </Text>
                                )}
                            </View>
                        </Pressable>
                    );
                }}
            />
        </>
    );
}

const styles = StyleSheet.create({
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