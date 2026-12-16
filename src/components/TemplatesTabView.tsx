import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Exercise, WorkoutTemplateWithExercises } from '../types';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface TemplatesTabViewProps {
    templates: WorkoutTemplateWithExercises[];
    exerciseById: Map<number, Exercise>;
    todayDow: number;
    seedingStarter: boolean;
    contentBottomPadding: number;
    onNewTemplate: () => void;
    onEditTemplate: (tpl: WorkoutTemplateWithExercises) => void;
    onDeleteTemplate: (tpl: WorkoutTemplateWithExercises) => void;
    onSeedStarterSplit: () => void;
    onJumpToExercise: (slug: string) => void;
    onStartTimer: (seconds: number) => void;
}

export function TemplatesTabView({
                                     templates,
                                     exerciseById,
                                     todayDow,
                                     seedingStarter,
                                     contentBottomPadding,
                                     onNewTemplate,
                                     onEditTemplate,
                                     onDeleteTemplate,
                                     onSeedStarterSplit,
                                     onJumpToExercise,
                                     onStartTimer,
                                 }: TemplatesTabViewProps) {
    return (
        <ScrollView
            contentContainerStyle={[
                styles.listContent,
                { paddingBottom: contentBottomPadding },
            ]}
        >
            <View style={styles.templateActionsRow}>
                <Pressable
                    style={styles.newTemplateBtn}
                    onPress={onNewTemplate}
                >
                    <Ionicons name="add" size={18} color="#0F172A" />
                    <Text style={styles.newTemplateBtnText}>New Template</Text>
                </Pressable>
            </View>

            {templates.length === 0 ? (
                <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>
                        Build Your Weekly Split
                    </Text>
                    <Text style={styles.emptyText}>
                        Plan Push / Pull / Legs or custom training days with
                        target rep ranges, rest timers, and Rest Days.
                    </Text>

                    <Pressable
                        style={[
                            styles.starterBtn,
                            seedingStarter && styles.buttonDisabled,
                        ]}
                        onPress={onSeedStarterSplit}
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
                        tpl.dayOfWeek !== null && tpl.dayOfWeek === todayDow;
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
                                                isToday && styles.dayBadgeToday,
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
                                                {isToday ? ' · TODAY' : ''}
                                            </Text>
                                        </View>

                                        {tpl.isRestDay && (
                                            <View style={styles.restBadge}>
                                                <Text
                                                    style={styles.restBadgeText}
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
                                        onPress={() => onEditTemplate(tpl)}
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
                                        onPress={() => onDeleteTemplate(tpl)}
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
                                    Active recovery, mobility, or full rest — no
                                    lifting sets scheduled.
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
                                                style={styles.templateExRow}
                                            >
                                                <Pressable
                                                    style={
                                                        styles.templateExMain
                                                    }
                                                    onPress={() => {
                                                        if (ex && !isArchived) {
                                                            onJumpToExercise(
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
                                                    <View style={{ flex: 1 }}>
                                                        <Text
                                                            style={[
                                                                styles.templateExName,
                                                                isArchived &&
                                                                styles.archivedText,
                                                            ]}
                                                            numberOfLines={1}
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
                                                            {item.targetSets} ×{' '}
                                                            {item.targetReps}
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
                                                                onStartTimer(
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

                                                    {ex && !isArchived ? (
                                                        <Pressable
                                                            style={
                                                                styles.logMiniBtn
                                                            }
                                                            onPress={() =>
                                                                onJumpToExercise(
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
    );
}

const styles = StyleSheet.create({
    listContent: {
        paddingHorizontal: 16,
        paddingTop: 4,
        gap: 10,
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