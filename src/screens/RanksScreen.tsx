import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ScreenShell } from '../components/ScreenShell';
import { ALL_RANK_SLOTS, RANK_SLOT_LABELS } from '../data/rankStandards';
import { useDockInset } from '../hooks/useDockInset';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { SlotRankSummary } from '../types';

export function RanksScreen() {
    const overallRank = useWorkoutStore((s) => s.overallRank);
    const profile = useWorkoutStore((s) => s.profile);
    const { contentBottomPadding } = useDockInset();

    const slotMap = useMemo(() => {
        const map = new Map<string, SlotRankSummary>();
        for (const entry of overallRank.slotBreakdown) {
            map.set(entry.slot, entry);
        }
        return map;
    }, [overallRank.slotBreakdown]);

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
                        5 Core Movement Patterns · {profile?.bodyweightKg ?? 80} kg BW
                    </Text>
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
                            <Text style={styles.heroLabel}>OVERALL HORSEPOWER</Text>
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
                                {overallRank.filledSlotsCount}/{overallRank.totalSlotsCount}{' '}
                                patterns
                            </Text>
                        </View>
                    </View>

                    <View style={styles.progressTrack}>
                        <View
                            style={[
                                styles.progressFill,
                                {
                                    width: `${Math.round(overallRank.progressToNext * 100)}%`,
                                    backgroundColor: overallRank.effectiveRank.color,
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
                            {overallRank.nextCapTier.level < overallRank.uncappedRank.level
                                ? `${overallRank.uncappedRank.name} pace — log ${overallRank.slotsNeededToUnlock} more movement ${overallRank.slotsNeededToUnlock === 1 ? 'pattern' : 'patterns'} to unlock ${overallRank.nextCapTier.name} cap.`
                                : `${overallRank.nextCapTier.name} ready — log ${overallRank.slotsNeededToUnlock} more movement ${overallRank.slotsNeededToUnlock === 1 ? 'pattern' : 'patterns'} to unlock.`}
                        </Text>
                    </View>
                )}

                {/* 5 Core Pattern Cards */}
                <Text style={styles.sectionTitle}>MOVEMENT PATTERNS</Text>

                {ALL_RANK_SLOTS.map((slot) => {
                    const entry = slotMap.get(slot);

                    if (!entry) {
                        return (
                            <View key={slot} style={[styles.card, styles.emptySlotCard]}>
                                <View style={styles.slotHeader}>
                                    <Text style={styles.slotName}>
                                        {RANK_SLOT_LABELS[slot]}
                                    </Text>
                                    <Text style={styles.unloggedBadge}>Not Logged</Text>
                                </View>
                                <Text style={styles.emptySlotHint}>
                                    Log a {RANK_SLOT_LABELS[slot].toLowerCase()} lift in the Log
                                    tab to fill this slot.
                                </Text>
                            </View>
                        );
                    }

                    const { rank } = entry;

                    return (
                        <View key={slot} style={styles.card}>
                            <View style={styles.slotHeader}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.slotOverline}>
                                        {RANK_SLOT_LABELS[slot].toUpperCase()}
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
                                            borderColor: rank.tier.color,
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.tierPillText,
                                            { color: rank.tier.color },
                                        ]}
                                    >
                                        Tier {rank.tier.level} · {rank.tier.name}
                                    </Text>
                                </View>
                            </View>

                            <Text style={styles.slotStats}>
                                Best Est. 1RM:{' '}
                                <Text style={styles.highlightValue}>
                                    {rank.estimated1RmKg} kg
                                </Text>{' '}
                                ({rank.bodyweightRatio}x BW)
                            </Text>

                            <View style={styles.progressTrack}>
                                <View
                                    style={[
                                        styles.progressFill,
                                        {
                                            width: `${Math.round(rank.progressToNext * 100)}%`,
                                            backgroundColor: rank.tier.color,
                                        },
                                    ]}
                                />
                            </View>
                        </View>
                    );
                })}

                {/* Horse Benchmarks Teaser */}
                <View style={styles.teaserCard}>
                    <Text style={styles.sectionTitle}>HORSE BENCHMARKS</Text>
                    <Text style={styles.emptySlotHint}>
                        Real-horse strength and session tonnage milestones (Shetland Pony
                        1RM, Clydesdale tonnage) are coming in the next v0.2.0 milestone.
                    </Text>
                </View>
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
        marginTop: 4,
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
    unloggedBadge: {
        color: '#64748B',
        fontSize: 12,
        fontWeight: '700',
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
    teaserCard: {
        backgroundColor: '#1E293B',
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: '#334155',
        gap: 6,
        marginTop: 4,
    },
});