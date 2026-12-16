import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import {
    BODY_SILHOUETTE_PATHS,
    BODY_SILHOUETTE_VIEWBOX,
    BodySide,
} from '../data/bodySilhouettePaths';
import { RANK_TIERS } from '../data/rankStandards';
import { BodyRegion, BodyRegionRankSummary, WeightUnit } from '../types';
import { formatDuration, formatWeight } from '../utils/units';

interface BodyRankMapProps {
    regions: BodyRegionRankSummary[];
    unit: WeightUnit;
    onPressTrainRegion: (
        region: BodyRegion,
        exerciseSlug: string | null,
    ) => void;
}

const REGION_RENDER_ORDER: BodyRegion[] = [
    'back',
    'chest',
    'core',
    'legs',
    'shoulders',
    'arms',
];

const UNLOGGED_FILL = '#1A263C';
const UNLOGGED_STROKE = '#475569';
const NEUTRAL_BODY_FILL = '#131D30';
const NEUTRAL_BODY_STROKE = '#334155';

export function BodyRankMap({
                                regions,
                                unit,
                                onPressTrainRegion,
                            }: BodyRankMapProps) {
    const [side, setSide] = useState<BodySide>('front');
    const [selectedRegion, setSelectedRegion] = useState<BodyRegion>('chest');

    const regionMap = useMemo(() => {
        const map = new Map<BodyRegion, BodyRegionRankSummary>();
        for (const item of regions) {
            map.set(item.region, item);
        }
        return map;
    }, [regions]);

    const activeSummary = regionMap.get(selectedRegion) ?? regions[0] ?? null;
    const anatomy = BODY_SILHOUETTE_PATHS[side];

    const handleSelectRegion = (region: BodyRegion) => {
        setSelectedRegion(region);
        if (region === 'back') {
            setSide('back');
        } else if (region === 'chest' || region === 'core') {
            setSide('front');
        }
    };

    const getRegionVisual = (region: BodyRegion) => {
        const summary = regionMap.get(region);
        const isSelected = selectedRegion === region;
        const isLogged = Boolean(summary?.isLogged && summary.rank);
        const fill =
            isLogged && summary?.rank ? summary.rank.tier.color : UNLOGGED_FILL;
        const fillOpacity = isLogged
            ? isSelected
                ? 0.96
                : 0.78
            : isSelected
                ? 0.95
                : 0.75;
        const stroke = isSelected
            ? '#F8FAFC'
            : isLogged
                ? '#0F172A'
                : UNLOGGED_STROKE;
        const strokeWidth = isSelected ? 1.9 : 1.1;

        return { fill, fillOpacity, stroke, strokeWidth };
    };

    return (
        <View style={styles.wrapper}>
            {/* Top Card: Side Switch + Ladder + Anatomical SVG Silhouette */}
            <View style={styles.card}>
                <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>BODY-TO-RANK MAP</Text>
                        <Text style={styles.cardSub}>
                            Tap any muscle group or row to inspect
                        </Text>
                    </View>

                    <View style={styles.sideToggle}>
                        <Pressable
                            style={[
                                styles.sideButton,
                                side === 'front' && styles.sideButtonActive,
                            ]}
                            onPress={() => setSide('front')}
                        >
                            <Text
                                style={[
                                    styles.sideButtonText,
                                    side === 'front' &&
                                    styles.sideButtonTextActive,
                                ]}
                            >
                                Front
                            </Text>
                        </Pressable>

                        <Pressable
                            style={[
                                styles.sideButton,
                                side === 'back' && styles.sideButtonActive,
                            ]}
                            onPress={() => setSide('back')}
                        >
                            <Text
                                style={[
                                    styles.sideButtonText,
                                    side === 'back' &&
                                    styles.sideButtonTextActive,
                                ]}
                            >
                                Back
                            </Text>
                        </Pressable>
                    </View>
                </View>

                <View style={styles.splitRow}>
                    {/* Left Column: Top-to-bottom Rank Ladder */}
                    <View style={styles.ladderCol}>
                        {regions.map((item) => {
                            const isSelected = item.region === selectedRegion;
                            const tierColor = item.rank?.tier.color ?? '#475569';
                            const tierLabel = item.rank?.tier.name ?? 'Unlogged';

                            return (
                                <Pressable
                                    key={item.region}
                                    style={[
                                        styles.ladderRow,
                                        isSelected && {
                                            borderColor: item.isLogged
                                                ? tierColor
                                                : '#67C5AF',
                                            backgroundColor: '#0F172A',
                                        },
                                    ]}
                                    onPress={() =>
                                        handleSelectRegion(item.region)
                                    }
                                >
                                    <View
                                        style={[
                                            styles.colorBar,
                                            { backgroundColor: tierColor },
                                        ]}
                                    />
                                    <View style={styles.ladderTextCol}>
                                        <Text style={styles.ladderRegion}>
                                            {item.label}
                                        </Text>
                                        <Text
                                            style={[
                                                styles.ladderTier,
                                                {
                                                    color: item.isLogged
                                                        ? tierColor
                                                        : '#64748B',
                                                },
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {tierLabel}
                                        </Text>
                                    </View>
                                </Pressable>
                            );
                        })}
                    </View>

                    {/* Right Column: Interactive Anatomical SVG */}
                    <View style={styles.svgCol}>
                        <Svg
                            width="100%"
                            height={332}
                            viewBox={BODY_SILHOUETTE_VIEWBOX}
                        >
                            <G>
                                {anatomy.basePaths.map((d, idx) => (
                                    <Path
                                        key={`base-${idx}`}
                                        d={d}
                                        fill={NEUTRAL_BODY_FILL}
                                        stroke={NEUTRAL_BODY_STROKE}
                                        strokeWidth={1.3}
                                        strokeLinejoin="round"
                                    />
                                ))}
                            </G>

                            {REGION_RENDER_ORDER.map((region) => {
                                const paths = anatomy.regions[region];
                                if (!paths || paths.length === 0) return null;
                                const vis = getRegionVisual(region);

                                return (
                                    <G
                                        key={region}
                                        onPress={() =>
                                            handleSelectRegion(region)
                                        }
                                    >
                                        {paths.map((d, idx) => (
                                            <Path
                                                key={`${region}-${idx}`}
                                                d={d}
                                                fill={vis.fill}
                                                fillOpacity={vis.fillOpacity}
                                                stroke={vis.stroke}
                                                strokeWidth={vis.strokeWidth}
                                                strokeLinejoin="round"
                                            />
                                        ))}
                                    </G>
                                );
                            })}

                            <G>
                                {anatomy.detailLines.map((d, idx) => (
                                    <Path
                                        key={`detail-${idx}`}
                                        d={d}
                                        fill="none"
                                        stroke="#0F172A"
                                        strokeOpacity={0.55}
                                        strokeWidth={1.35}
                                        strokeLinecap="round"
                                    />
                                ))}
                                {anatomy.detailLines.map((d, idx) => (
                                    <Path
                                        key={`detail-hi-${idx}`}
                                        d={d}
                                        fill="none"
                                        stroke="#CBD5E1"
                                        strokeOpacity={0.28}
                                        strokeWidth={0.8}
                                        strokeLinecap="round"
                                    />
                                ))}
                            </G>
                        </Svg>

                        <Text style={styles.viewCaption}>
                            {side === 'front' ? 'FRONT VIEW' : 'BACK VIEW'}
                        </Text>
                    </View>
                </View>

                <View style={styles.legendRow}>
                    {RANK_TIERS.map((tier) => (
                        <View key={tier.id} style={styles.legendItem}>
                            <View
                                style={[
                                    styles.legendDot,
                                    { backgroundColor: tier.color },
                                ]}
                            />
                            <Text style={styles.legendText}>{tier.name}</Text>
                        </View>
                    ))}
                </View>
            </View>

            {/* Selected Region Detail Card */}
            {activeSummary && (
                <View style={styles.detailCard}>
                    <View style={styles.detailHeader}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.detailOverline}>
                                {activeSummary.label.toUpperCase()}
                            </Text>
                            <Text style={styles.detailTitle}>
                                {activeSummary.exerciseName ??
                                    'No ranked sets logged'}
                            </Text>
                        </View>

                        {activeSummary.rank ? (
                            <View
                                style={[
                                    styles.tierPill,
                                    {
                                        backgroundColor: `${activeSummary.rank.tier.color}22`,
                                        borderColor:
                                        activeSummary.rank.tier.color,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.tierPillText,
                                        {
                                            color: activeSummary.rank.tier
                                                .color,
                                        },
                                    ]}
                                >
                                    Tier {activeSummary.rank.tier.level} ·{' '}
                                    {activeSummary.rank.tier.name}
                                </Text>
                            </View>
                        ) : (
                            <Text style={styles.unloggedTag}>Unlogged</Text>
                        )}
                    </View>

                    {activeSummary.rank ? (
                        (activeSummary.rank.effectiveDurationSeconds ?? 0) >
                        0 ? (
                            <Text style={styles.detailStats}>
                                Best Hold:{' '}
                                <Text style={styles.detailHighlight}>
                                    {formatDuration(
                                        activeSummary.rank
                                            .effectiveDurationSeconds ?? 0,
                                    )}
                                </Text>{' '}
                                (Weighted-adjusted)
                            </Text>
                        ) : (
                            <Text style={styles.detailStats}>
                                Best Est. 1RM:{' '}
                                <Text style={styles.detailHighlight}>
                                    {formatWeight(
                                        activeSummary.rank.estimated1RmKg,
                                        unit,
                                    )}
                                </Text>{' '}
                                ({activeSummary.rank.bodyweightRatio}x BW)
                            </Text>
                        )
                    ) : (
                        <Text style={styles.detailStats}>
                            Log a ranked exercise targeting{' '}
                            {activeSummary.label.toLowerCase()} to light up this
                            region on your body map.
                        </Text>
                    )}

                    <Pressable
                        style={styles.trainButton}
                        onPress={() =>
                            onPressTrainRegion(
                                activeSummary.region,
                                activeSummary.exerciseSlug,
                            )
                        }
                    >
                        <Text style={styles.trainButtonText}>
                            {activeSummary.exerciseName
                                ? `Log ${activeSummary.exerciseName} →`
                                : `Train ${activeSummary.label} →`}
                        </Text>
                    </Pressable>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        gap: 12,
    },
    card: {
        backgroundColor: '#1E293B',
        borderRadius: 16,
        padding: 14,
        borderWidth: 1,
        borderColor: '#334155',
        gap: 12,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
    },
    cardTitle: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 0.8,
    },
    cardSub: {
        color: '#64748B',
        fontSize: 11,
        marginTop: 2,
    },
    sideToggle: {
        flexDirection: 'row',
        backgroundColor: '#0F172A',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 3,
        gap: 2,
    },
    sideButton: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 7,
    },
    sideButtonActive: {
        backgroundColor: '#67C5AF22',
    },
    sideButtonText: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '700',
    },
    sideButtonTextActive: {
        color: '#67C5AF',
    },
    splitRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    ladderCol: {
        flex: 0.95,
        gap: 7,
    },
    ladderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#0F172A88',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        paddingVertical: 8,
        paddingHorizontal: 9,
        gap: 8,
    },
    colorBar: {
        width: 4,
        height: 28,
        borderRadius: 99,
    },
    ladderTextCol: {
        flex: 1,
    },
    ladderRegion: {
        color: '#F8FAFC',
        fontSize: 13,
        fontWeight: '700',
    },
    ladderTier: {
        fontSize: 11,
        fontWeight: '800',
        marginTop: 1,
    },
    svgCol: {
        flex: 1.12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    viewCaption: {
        color: '#64748B',
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 1,
        marginTop: 2,
    },
    legendRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 8,
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: '#334155',
    },
    legendItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    legendDot: {
        width: 8,
        height: 8,
        borderRadius: 99,
    },
    legendText: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: '600',
    },
    detailCard: {
        backgroundColor: '#1E293B',
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: '#334155',
        gap: 10,
    },
    detailHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 10,
    },
    detailOverline: {
        color: '#67C5AF',
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 0.8,
    },
    detailTitle: {
        color: '#F8FAFC',
        fontSize: 16,
        fontWeight: '800',
        marginTop: 2,
    },
    detailStats: {
        color: '#94A3B8',
        fontSize: 13,
        lineHeight: 18,
    },
    detailHighlight: {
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
    unloggedTag: {
        color: '#64748B',
        fontSize: 12,
        fontWeight: '700',
    },
    trainButton: {
        backgroundColor: '#67C5AF22',
        borderWidth: 1,
        borderColor: '#67C5AF66',
        borderRadius: 10,
        paddingVertical: 10,
        alignItems: 'center',
    },
    trainButtonText: {
        color: '#67C5AF',
        fontSize: 13,
        fontWeight: '800',
    },
});