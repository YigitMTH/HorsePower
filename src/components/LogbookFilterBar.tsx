import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import {
    ALL_EXERCISE_TAGS,
    ALL_MUSCLE_GROUPS,
    EXERCISE_TAG_LABELS,
    MUSCLE_GROUP_LABELS,
} from '../data/rankStandards';
import { ExerciseTag, MuscleGroup } from '../types';

export type LogScope = 'month' | 'all';

interface LogbookFilterBarProps {
    scopeTitle: string;
    count: number;
    showScopeToggle: boolean;
    logScope: LogScope;
    onChangeScope: (scope: LogScope) => void;
    showFilters: boolean;
    onToggleFilters: () => void;
    activeFilterCount: number;
    searchQuery: string;
    onChangeSearch: (query: string) => void;
    selectedMuscle: MuscleGroup | 'all';
    onChangeMuscle: (muscle: MuscleGroup | 'all') => void;
    selectedTags: ExerciseTag[];
    onToggleTag: (tag: ExerciseTag) => void;
    onClearFilters: () => void;
}

export function LogbookFilterBar({
                                     scopeTitle,
                                     count,
                                     showScopeToggle,
                                     logScope,
                                     onChangeScope,
                                     showFilters,
                                     onToggleFilters,
                                     activeFilterCount,
                                     searchQuery,
                                     onChangeSearch,
                                     selectedMuscle,
                                     onChangeMuscle,
                                     selectedTags,
                                     onToggleTag,
                                     onClearFilters,
                                 }: LogbookFilterBarProps) {
    return (
        <View style={styles.logbookHeaderCard}>
            <View style={styles.logbookTitleRow}>
                <View>
                    <Text style={styles.logbookOverline}>LOGBOOK</Text>
                    <Text style={styles.logbookScopeTitle}>
                        {scopeTitle} ({count})
                    </Text>
                </View>

                <View style={styles.logbookHeaderActions}>
                    {showScopeToggle && (
                        <View style={styles.scopeToggle}>
                            <Pressable
                                style={[
                                    styles.scopeBtn,
                                    logScope === 'month' &&
                                    styles.scopeBtnActive,
                                ]}
                                onPress={() => onChangeScope('month')}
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
                                    logScope === 'all' && styles.scopeBtnActive,
                                ]}
                                onPress={() => onChangeScope('all')}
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
                        onPress={onToggleFilters}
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
                            onChangeText={onChangeSearch}
                            placeholder="Filter sets by exercise, muscle, tag..."
                            placeholderTextColor="#64748B"
                            autoCorrect={false}
                        />
                        {searchQuery.length > 0 && (
                            <Pressable
                                onPress={() => onChangeSearch('')}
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
                            onPress={() => onChangeMuscle('all')}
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
                                    onPress={() => onChangeMuscle(group)}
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
                                    onPress={() => onToggleTag(tag)}
                                >
                                    <Text
                                        style={[
                                            styles.tagChipText,
                                            active && styles.tagChipTextActive,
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
                            onPress={onClearFilters}
                        >
                            <Text style={styles.clearFiltersText}>
                                Reset filters
                            </Text>
                        </Pressable>
                    )}
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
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
});