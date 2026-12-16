import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BodyRankMap } from '../components/BodyRankMap';
import { ScreenShell } from '../components/ScreenShell';
import { hasDurationStandard } from '../data/exerciseAnatomy';
import { ALL_RANK_SLOTS, RANK_SLOT_LABELS } from '../data/rankStandards';
import {
    formatMilestoneMetric,
    MilestoneId,
} from '../engine/milestoneEngine';
import { useDockInset } from '../hooks/useDockInset';
import { RootTabParamList } from '../navigation/types';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { BodyRegion, RankSlot, SlotRankSummary } from '../types';
import { formatWeight } from '../utils/units';

type RanksViewMode = 'patterns' | 'body_map';
type Props = BottomTabScreenProps<RootTabParamList, 'Ranks'>;
type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const MILESTONE_ICONS: Record<MilestoneId, IoniconName> = {
    iron_trifecta: 'barbell-outline',
    workhorse: 'flame-outline',
    heavy_haul: 'layers-outline',
    outrider: 'calendar-outline',
    long_stride: 'stopwatch-outline',
    full_harness: 'shield-checkmark-outline',
};

export function RanksScreen({ navigation }: Props) {
    const [viewMode, setViewMode] = useState<RanksViewMode>('patterns');

    const overallRank = useWorkoutStore((s) => s.overallRank);
    const bodyRegionRanks = useWorkoutStore((s) => s.bodyRegionRanks);
    const milestones = useWorkoutStore((s) => s.milestones);
    const exercises = useWorkoutStore((s) => s.exercises);
    const profile = useWorkoutStore((s) => s.profile);
    const { contentBottomPadding } = useDockInset();

    const unit = profile?.unit ?? 'kg';

    const slotMap = useMemo(() => {
        const map = new Map<string, SlotRankSummary>();
        for (const entry of overallRank.slotBreakdown) {
            map.set(entry.slot, entry);
        }
        return map;
    }, [overallRank.slotBreakdown]);

    const jumpToExercise = (slug?: string) => {
        navigation.navigate('Log', {
            exerciseSlug: slug,
            ts: Date.now(),
        });
    };

    const handlePressSlot = (slot: RankSlot, loggedSlug?: string) => {
        if (loggedSlug && exercises.some((ex) => ex.slug === loggedSlug)) {
            jumpToExercise(loggedSlug);
            return;
        }
        const match = exercises.find(
            (ex) => ex.rankSlot === slot && ex.trackingMode === 'weight_reps',
        );
        jumpToExercise(match?.slug);
    };

    const handlePressBodyRegion = (
        region: BodyRegion,
        loggedSlug: string | null,
    ) => {
        if (loggedSlug && exercises.some((ex) => ex.slug === loggedSlug)) {
            jumpToExercise(loggedSlug);
            return;
        }
        const match = exercises.find(
            (ex) =>
                ex.muscleGroup === region &&
                (ex.trackingMode === 'weight_reps' ||
                    hasDurationStandard(ex.slug)),
        );
        jumpToExercise(match?.slug);
    };

    return (
        <ScreenShell>
            <ScrollView
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingBottom: contentBottomPadding },
                ]}
            >
                <View style={styles.header}>
                    <Text style={styles.screenTitle}>Ranks</Text>
                    <Text style={styles.subtitle}>
                        5 Core Movement Patterns ·{' '}
                        {formatWeight(profile?.bodyweightKg ?? 80, unit)} BW
                    </Text>
                </View>

                {/* Patterns | Body Map Toggle */}
                <View style={styles.segmented}>
                    <Pressable
                        style={[
                            styles.segmentButton,
                            viewMode === 'patterns' &&
                            styles.segmentButtonActive,
                        ]}
                        onPress={() => setViewMode('patterns')}
                    >
                        <Text
                            style={[
                                styles.segmentText,
                                viewMode === 'patterns' &&
                                styles.segmentTextActive,
                            ]}
                        >
                            Patterns
                        </Text>
                    </Pressable>

                    <Pressable
                        style={[
                            styles.segmentButton,
                            viewMode === 'body_map' &&
                            styles.segmentButtonActive,
                        ]}
                        onPress={() => setViewMode('body_map')}
                    >
                        <Text
                            style={[
                                styles.segmentText,
                                viewMode === 'body_map' &&
                                styles.segmentTextActive,
                            ]}
                        >
                            Body Map
                        </Text>
                    </Pressable>
                </View>

                {/* Overall Rank Hero Card */}
                <View
                    style={[
                        styles.heroCard,
                        { borderColor: overallRank.effectiveRank.color },
                    ]}
                >
                    <View style={styles.heroTop}>
                        <View>
                            <Text style={styles.heroLabel}>
                                OVERALL HORSEPOWER
                            </Text>
                            <Text
                                style={[
                                    styles.heroRankName,
                                    { color: overallRank.effectiveRank.color },
                                ]}
                            >
                                {overallRank.isCapped ? '🔒 ' : ''}
                                {overallRank.effectiveRank.name}
                            </Text>
                        </View>

                        <View style={styles.patternPill}>
                            <Text style={styles.patternPillText}>
                                {overallRank.filledSlotsCount}/
                                {overallRank.totalSlotsCount} patterns
                            </Text>
                        </View>
                    </View>

                    <View style={styles.progressTrack}>
                        <View
                            style={[
                                styles.progressFill,
                                {
                                    width: `${Math.round(overallRank.progressToNext * 100)}%`,
                                    backgroundColor:
                                    overallRank.effectiveRank.color,
                                },
                            ]}
                        />
                    </View>

                    <View style={styles.progressFooter}>
                        <Text style={styles.progressText}>
                            Tier {overallRank.effectiveRank.level} ·{' '}
                            {Math.round(overallRank.progressToNext * 100)}%
                        </Text>
                        <Text style={styles.progressText}>
                            {overallRank.nextTier
                                ? `Next: ${overallRank.nextTier.name}`
                                : 'Max Tier Reached'}
                        </Text>
                    </View>
                </View>

                {overallRank.isCapped && overallRank.nextCapTier && (
                    <View style={styles.capBanner}>
                        <Text style={styles.capBannerText}>
                            🔒{' '}
                            {overallRank.nextCapTier.level <
                            overallRank.uncappedRank.level
                                ? `${overallRank.uncappedRank.name} pace — log ${overallRank.slotsNeededToUnlock} more movement ${overallRank.slotsNeededToUnlock === 1 ? 'pattern' : 'patterns'} to unlock ${overallRank.nextCapTier.name} cap.`
                                : `${overallRank.nextCapTier.name} ready — log ${overallRank.slotsNeededToUnlock} more movement ${overallRank.slotsNeededToUnlock === 1 ? 'pattern' : 'patterns'} to unlock.`}
                        </Text>
                    </View>
                )}

                {viewMode === 'body_map' ? (
                    <BodyRankMap
                        regions={bodyRegionRanks}
                        unit={unit}
                        onPressTrainRegion={handlePressBodyRegion}
                    />
                ) : (
                    <>
                        {/* 5 Core Pattern Cards */}
                        <Text style={styles.sectionTitle}>
                            MOVEMENT PATTERNS
                        </Text>

                        {ALL_RANK_SLOTS.map((slot) => {
                            const entry = slotMap.get(slot);

                            if (!entry) {
                                return (
                                    <Pressable
                                        key={slot}
                                        style={[
                                            styles.card,
                                            styles.emptySlotCard,
                                        ]}
                                        onPress={() => handlePressSlot(slot)}
                                    >
                                        <View style={styles.slotHeader}>
                                            <Text style={styles.slotName}>
                                                {RANK_SLOT_LABELS[slot]}
                                            </Text>
                                            <Text style={styles.jumpAction}>
                                                Log lift →
                                            </Text>
                                        </View>
                                        <Text style={styles.emptySlotHint}>
                                            Tap to log a{' '}
                                            {RANK_SLOT_LABELS[
                                                slot
                                                ].toLowerCase()}{' '}
                                            lift and fill this slot.
                                        </Text>
                                    </Pressable>
                                );
                            }

                            const { rank } = entry;

                            return (
                                <Pressable
                                    key={slot}
                                    style={styles.card}
                                    onPress={() =>
                                        handlePressSlot(
                                            slot,
                                            entry.exerciseSlug,
                                        )
                                    }
                                >
                                    <View style={styles.slotHeader}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.slotOverline}>
                                                {RANK_SLOT_LABELS[
                                                    slot
                                                    ].toUpperCase()}
                                            </Text>
                                            <Text style={styles.slotName}>
                                                {entry.exerciseName}
                                            </Text>
                                        </View>

                                        <View
                                            style={[
                                                styles.tierPill,
                                                {
                                                    backgroundColor: `${rank.tier.color}22`,
                                                    borderColor:
                                                    rank.tier.color,
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.tierPillText,
                                                    { color: rank.tier.color },
                                                ]}
                                            >
                                                Tier {rank.tier.level} ·{' '}
                                                {rank.tier.name}
                                            </Text>
                                        </View>
                                    </View>

                                    <Text style={styles.slotStats}>
                                        Best Est. 1RM:{' '}
                                        <Text style={styles.highlightValue}>
                                            {formatWeight(
                                                rank.estimated1RmKg,
                                                unit,
                                            )}
                                        </Text>{' '}
                                        ({rank.bodyweightRatio}x BW)
                                    </Text>

                                    <View style={styles.progressTrack}>
                                        <View
                                            style={[
                                                styles.progressFill,
                                                {
                                                    width: `${Math.round(rank.progressToNext * 100)}%`,
                                                    backgroundColor:
                                                    rank.tier.color,
                                                },
                                            ]}
                                        />
                                    </View>
                                </Pressable>
                            );
                        })}

                        {/* Stable Milestones */}
                        <Text style={styles.sectionTitle}>
                            STABLE MILESTONES
                        </Text>

                        {milestones.map((item) => {
                            const currentText =
                                item.currentLabelOverride ??
                                formatMilestoneMetric(
                                    item.currentValue,
                                    item.formatKind,
                                    unit,
                                );
                            const targetText = item.isMaxed
                                ? 'Max Tier Reached'
                                : `Next: ${
                                    item.nextLabelOverride ??
                                    formatMilestoneMetric(
                                        item.nextTarget ?? 0,
                                        item.formatKind,
                                        unit,
                                    )
                                }`;

                            return (
                                <View key={item.id} style={styles.card}>
                                    <View style={styles.milestoneHeader}>
                                        <View
                                            style={[
                                                styles.milestoneIconBox,
                                                {
                                                    backgroundColor: `${item.accentColor}1F`,
                                                    borderColor: `${item.accentColor}55`,
                                                },
                                            ]}
                                        >
                                            <Ionicons
                                                name={MILESTONE_ICONS[item.id]}
                                                size={18}
                                                color={item.accentColor}
                                            />
                                        </View>

                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.milestoneTitle}>
                                                {item.title}
                                            </Text>
                                            <Text style={styles.milestoneSub}>
                                                {item.subtitle}
                                            </Text>
                                        </View>

                                        <View
                                            style={[
                                                styles.levelPill,
                                                {
                                                    backgroundColor: `${item.accentColor}22`,
                                                    borderColor:
                                                    item.accentColor,
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.levelPillText,
                                                    { color: item.accentColor },
                                                ]}
                                            >
                                                {item.isMaxed
                                                    ? 'MAX'
                                                    : `Lv. ${item.level}`}
                                            </Text>
                                        </View>
                                    </View>

                                    <View style={styles.milestoneValueRow}>
                                        <Text style={styles.milestoneCurrent}>
                                            {currentText}
                                        </Text>
                                        <Text style={styles.milestoneTarget}>
                                            {targetText}
                                        </Text>
                                    </View>

                                    <View style={styles.progressTrack}>
                                        <View
                                            style={[
                                                styles.progressFill,
                                                {
                                                    width: `${Math.round(item.progress * 100)}%`,
                                                    backgroundColor:
                                                    item.accentColor,
                                                },
                                            ]}
                                        />
                                    </View>

                                    <View style={styles.progressFooter}>
                                        <Text style={styles.progressText}>
                                            {item.percent}%
                                        </Text>
                                        <Text style={styles.progressText}>
                                            {item.level}/{item.maxLevel} tiers
                                        </Text>
                                    </View>
                                </View>
                            );
                        })}
                    </>
                )}
            </ScrollView>
        </ScreenShell>
    );
}

const styles = StyleSheet.create({
    scrollContent: {
        padding: 16,
        gap: 12,
    },
    header: {
        marginBottom: 2,
    },
    screenTitle: {
        color: '#F8FAFC',
        fontSize: 26,
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    subtitle: {
        color: '#94A3B8',
        fontSize: 13,
        marginTop: 2,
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
    heroCard: {
        backgroundColor: '#1E293B',
        borderRadius: 16,
        padding: 16,
        borderWidth: 1.5,
        gap: 12,
    },
    heroTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 10,
    },
    heroLabel: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.8,
    },
    heroRankName: {
        fontSize: 24,
        fontWeight: '800',
        marginTop: 2,
    },
    patternPill: {
        backgroundColor: '#0F172A',
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 10,
        paddingVertical: 5,
    },
    patternPillText: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
    },
    capBanner: {
        backgroundColor: '#F59E0B1A',
        borderWidth: 1,
        borderColor: '#F59E0B66',
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 9,
    },
    capBannerText: {
        color: '#FDE68A',
        fontSize: 12,
        fontWeight: '600',
        lineHeight: 17,
    },
    sectionTitle: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 0.8,
        marginTop: 6,
    },
    card: {
        backgroundColor: '#1E293B',
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: '#334155',
        gap: 8,
    },
    emptySlotCard: {
        borderStyle: 'dashed',
        borderColor: '#334155',
        backgroundColor: '#1E293B88',
    },
    slotHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 10,
    },
    slotOverline: {
        color: '#67C5AF',
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 0.8,
    },
    slotName: {
        color: '#F8FAFC',
        fontSize: 16,
        fontWeight: '800',
        marginTop: 1,
    },
    jumpAction: {
        color: '#67C5AF',
        fontSize: 12,
        fontWeight: '800',
    },
    emptySlotHint: {
        color: '#94A3B8',
        fontSize: 13,
        lineHeight: 18,
    },
    slotStats: {
        color: '#94A3B8',
        fontSize: 13,
    },
    highlightValue: {
        color: '#F8FAFC',
        fontWeight: '700',
    },
    tierPill: {
        borderWidth: 1,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    tierPillText: {
        fontSize: 12,
        fontWeight: '800',
    },
    milestoneHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    milestoneIconBox: {
        width: 34,
        height: 34,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    milestoneTitle: {
        color: '#F8FAFC',
        fontSize: 15,
        fontWeight: '800',
    },
    milestoneSub: {
        color: '#94A3B8',
        fontSize: 11,
        marginTop: 1,
    },
    levelPill: {
        borderWidth: 1,
        borderRadius: 999,
        paddingHorizontal: 9,
        paddingVertical: 3,
    },
    levelPillText: {
        fontSize: 11,
        fontWeight: '800',
    },
    milestoneValueRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        gap: 8,
    },
    milestoneCurrent: {
        color: '#F8FAFC',
        fontSize: 16,
        fontWeight: '800',
    },
    milestoneTarget: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '600',
    },
    progressTrack: {
        height: 9,
        borderRadius: 999,
        backgroundColor: '#0F172A',
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: 999,
    },
    progressFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    progressText: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '600',
    },
});