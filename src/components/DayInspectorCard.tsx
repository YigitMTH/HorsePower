import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
    CalendarDayStatus,
    parseCalendarDateKey,
    ResolvedCalendarDay,
} from '../engine/calendarEngine';
import { Exercise, WorkoutTemplateWithExercises } from '../types';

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

export function formatFullDateLabel(dateKey: string): string {
    const date = parseCalendarDateKey(dateKey);
    return date.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

interface DayInspectorCardProps {
    day: ResolvedCalendarDay;
    workoutTemplates: WorkoutTemplateWithExercises[];
    exerciseById: Map<number, Exercise>;
    swapping: boolean;
    onToggleSwap: () => void;
    onClose: () => void;
    onOverrideDay: (
        dateKey: string,
        overrideType: 'template' | 'rest' | 'cancelled',
        templateId?: number | null,
    ) => void;
    onResetOverride: (dateKey: string) => void;
    onEditTemplate: (tpl: WorkoutTemplateWithExercises) => void;
    onCreateTemplate: () => void;
    onJumpToExercise: (slug?: string) => void;
}

export function DayInspectorCard({
                                     day,
                                     workoutTemplates,
                                     exerciseById,
                                     swapping,
                                     onToggleSwap,
                                     onClose,
                                     onOverrideDay,
                                     onResetOverride,
                                     onEditTemplate,
                                     onCreateTemplate,
                                     onJumpToExercise,
                                 }: DayInspectorCardProps) {
    const badgeMeta = STATUS_BADGE_META[day.status];
    const activeTemplate = day.effectiveTemplate;

    return (
        <View style={styles.dayCard}>
            <View style={styles.dayCardHeader}>
                <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.badgeRow}>
                        <View
                            style={[
                                styles.statusBadge,
                                {
                                    backgroundColor: `${badgeMeta.color}22`,
                                    borderColor: badgeMeta.color,
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.statusBadgeText,
                                    { color: badgeMeta.color },
                                ]}
                            >
                                {badgeMeta.label}
                            </Text>
                        </View>

                        {day.hasOverride && (
                            <View style={styles.overrideTag}>
                                <Text style={styles.overrideTagText}>
                                    CUSTOMIZED
                                </Text>
                            </View>
                        )}
                    </View>

                    <Text style={styles.dayCardDate}>
                        {formatFullDateLabel(day.dateKey)}
                    </Text>
                    <Text style={styles.dayCardPlanTitle}>
                        {day.setCount > 0
                            ? activeTemplate && !activeTemplate.isRestDay
                                ? `${activeTemplate.name} · ${day.setCount} ${day.setCount === 1 ? 'set' : 'sets'}`
                                : `${day.setCount} ${day.setCount === 1 ? 'set' : 'sets'} logged`
                            : day.status === 'rest'
                                ? activeTemplate?.name ?? 'Rest & Recovery Day'
                                : activeTemplate
                                    ? activeTemplate.name
                                    : 'No session scheduled'}
                    </Text>
                </View>

                <Pressable
                    style={styles.closeDayBtn}
                    onPress={onClose}
                    hitSlop={6}
                >
                    <Ionicons name="close" size={16} color="#94A3B8" />
                </Pressable>
            </View>

            {/* Quick Day Override Controls (hidden on days with logged sets) */}
            {day.setCount === 0 && (
                <View style={styles.dayActionRow}>
                    <Pressable
                        style={[
                            styles.dayActionBtn,
                            swapping && styles.dayActionBtnActive,
                        ]}
                        onPress={onToggleSwap}
                    >
                        <Ionicons
                            name="swap-horizontal"
                            size={14}
                            color="#67C5AF"
                        />
                        <Text style={styles.dayActionText}>
                            {activeTemplate && !activeTemplate.isRestDay
                                ? 'Swap Plan'
                                : 'Assign Plan'}
                        </Text>
                    </Pressable>

                    <Pressable
                        style={[
                            styles.dayActionBtn,
                            day.status === 'rest' && styles.dayActionBtnPurple,
                        ]}
                        onPress={() => onOverrideDay(day.dateKey, 'rest')}
                    >
                        <Ionicons
                            name="moon-outline"
                            size={14}
                            color="#A78BFA"
                        />
                        <Text style={styles.dayActionText}>Rest</Text>
                    </Pressable>

                    {day.hasOverride && (
                        <Pressable
                            style={styles.dayActionBtn}
                            onPress={() => onResetOverride(day.dateKey)}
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
            )}

            {/* Inline Swap / Assign Template Drawer */}
            {day.setCount === 0 && swapping && (
                <View style={styles.swapBox}>
                    <Text style={styles.swapTitle}>
                        Pick a plan for this date only:
                    </Text>

                    {workoutTemplates.length === 0 ? (
                        <Text style={styles.swapEmpty}>
                            No workout templates yet. Create one below.
                        </Text>
                    ) : (
                        <View style={styles.swapChipWrap}>
                            {workoutTemplates.map((tpl) => {
                                const isCurrent =
                                    activeTemplate?.id === tpl.id &&
                                    day.status !== 'cancelled';
                                return (
                                    <Pressable
                                        key={tpl.id}
                                        style={[
                                            styles.swapChip,
                                            isCurrent && styles.swapChipActive,
                                        ]}
                                        onPress={() =>
                                            onOverrideDay(
                                                day.dateKey,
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
                        onPress={onCreateTemplate}
                    >
                        <Ionicons name="add" size={14} color="#67C5AF" />
                        <Text style={styles.swapNewBtnText}>
                            Create New Template
                        </Text>
                    </Pressable>
                </View>
            )}

            {/* Planned Exercises Preview + Quick Log Buttons */}
            {activeTemplate &&
                !activeTemplate.isRestDay &&
                day.status !== 'cancelled' && (
                    <View style={styles.dayExList}>
                        <View style={styles.dayExHeader}>
                            <Text style={styles.dayExOverline}>
                                SCHEDULED EXERCISES
                            </Text>
                            <Pressable
                                onPress={() => onEditTemplate(activeTemplate)}
                                hitSlop={6}
                            >
                                <Text style={styles.editPlanLink}>
                                    Edit template
                                </Text>
                            </Pressable>
                        </View>

                        {activeTemplate.exercises.map((item, idx) => {
                            const ex = exerciseById.get(item.exerciseId);
                            if (!ex) return null;
                            return (
                                <View key={item.id} style={styles.dayExRow}>
                                    <Text
                                        style={styles.dayExName}
                                        numberOfLines={1}
                                    >
                                        {idx + 1}. {ex.name} ·{' '}
                                        <Text style={styles.dayExSpec}>
                                            {item.targetSets}×{item.targetReps}
                                        </Text>
                                    </Text>

                                    {!ex.isArchived && (
                                        <Pressable
                                            style={styles.logMiniBtn}
                                            onPress={() =>
                                                onJumpToExercise(ex.slug)
                                            }
                                        >
                                            <Text style={styles.logMiniBtnText}>
                                                Log →
                                            </Text>
                                        </Pressable>
                                    )}
                                </View>
                            );
                        })}
                    </View>
                )}

            {/* Direct Log CTA when day is today and open */}
            {day.isToday && (!activeTemplate || activeTemplate.isRestDay) && (
                <Pressable
                    style={styles.quickLogCta}
                    onPress={() => onJumpToExercise()}
                >
                    <Text style={styles.quickLogCtaText}>Open Log Tab →</Text>
                </Pressable>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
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
    badgeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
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
});