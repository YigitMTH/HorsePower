import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { RANK_TIERS } from '../data/rankStandards';
import { BodyRegion, BodyRegionRankSummary, WeightUnit } from '../types';
import { formatWeight } from '../utils/units';

type BodySide = 'front' | 'back';

interface BodyRankMapProps {
    regions: BodyRegionRankSummary[];
    unit: WeightUnit;
    onPressTrainRegion: (region: BodyRegion, exerciseSlug: string | null) => void;
}

const UNLOGGED_FILL = '#1E293B';
const UNLOGGED_STROKE = '#475569';
const NEUTRAL_BODY_FILL = '#172235';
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
        const fill = isLogged && summary?.rank ? summary.rank.tier.color : UNLOGGED_FILL;
        const fillOpacity = isLogged ? (isSelected ? 0.98 : 0.76) : isSelected ? 0.95 : 0.7;
        const stroke = isSelected
            ? '#F8FAFC'
            : isLogged
                ? '#0F172A'
                : UNLOGGED_STROKE;
        const strokeWidth = isSelected ? 2.2 : 1.2;

        return { fill, fillOpacity, stroke, strokeWidth };
    };

    const shouldersVis = getRegionVisual('shoulders');
    const chestVis = getRegionVisual('chest');
    const backVis = getRegionVisual('back');
    const armsVis = getRegionVisual('arms');
    const coreVis = getRegionVisual('core');
    const legsVis = getRegionVisual('legs');

    return (
        <View style={styles.wrapper}>
            {/* Top Card: Side Switch + Ladder + Silhouette */}
            <View style={styles.card}>
                <View style={styles.cardHeader}>
                    <View>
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
                                    side === 'front' && styles.sideButtonTextActive,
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
                                    side === 'back' && styles.sideButtonTextActive,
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
                                    onPress={() => handleSelectRegion(item.region)}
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

                    {/* Right Column: Interactive SVG Body */}
                    <View style={styles.svgCol}>
                        <Svg width="100%" height={300} viewBox="0 0 180 340">
                            {/* Head & Neck */}
                            <Circle
                                cx={90}
                                cy={28}
                                r={16}
                                fill={NEUTRAL_BODY_FILL}
                                stroke={NEUTRAL_BODY_STROKE}
                                strokeWidth={1.5}
                            />
                            <Rect
                                x={82}
                                y={44}
                                width={16}
                                height={13}
                                rx={4}
                                fill={NEUTRAL_BODY_FILL}
                                stroke={NEUTRAL_BODY_STROKE}
                                strokeWidth={1.2}
                            />

                            {/* Shoulders (visible both front & back) */}
                            <G onPress={() => handleSelectRegion('shoulders')}>
                                <Path
                                    d="M 64 58 C 49 58 41 69 41 85 C 41 93 47 97 55 95 L 62 79 Z"
                                    fill={shouldersVis.fill}
                                    fillOpacity={shouldersVis.fillOpacity}
                                    stroke={shouldersVis.stroke}
                                    strokeWidth={shouldersVis.strokeWidth}
                                    strokeLinejoin="round"
                                />
                                <Path
                                    d="M 116 58 C 131 58 139 69 139 85 C 139 93 133 97 125 95 L 118 79 Z"
                                    fill={shouldersVis.fill}
                                    fillOpacity={shouldersVis.fillOpacity}
                                    stroke={shouldersVis.stroke}
                                    strokeWidth={shouldersVis.strokeWidth}
                                    strokeLinejoin="round"
                                />
                            </G>

                            {/* Arms (visible both front & back) */}
                            <G onPress={() => handleSelectRegion('arms')}>
                                <Path
                                    d="M 41 90 L 57 97 L 53 135 L 38 131 Z"
                                    fill={armsVis.fill}
                                    fillOpacity={armsVis.fillOpacity}
                                    stroke={armsVis.stroke}
                                    strokeWidth={armsVis.strokeWidth}
                                    strokeLinejoin="round"
                                />
                                <Path
                                    d="M 38 137 L 52 140 L 45 186 L 33 182 Z"
                                    fill={armsVis.fill}
                                    fillOpacity={armsVis.fillOpacity}
                                    stroke={armsVis.stroke}
                                    strokeWidth={armsVis.strokeWidth}
                                    strokeLinejoin="round"
                                />
                                <Path
                                    d="M 139 90 L 123 97 L 127 135 L 142 131 Z"
                                    fill={armsVis.fill}
                                    fillOpacity={armsVis.fillOpacity}
                                    stroke={armsVis.stroke}
                                    strokeWidth={armsVis.strokeWidth}
                                    strokeLinejoin="round"
                                />
                                <Path
                                    d="M 142 137 L 128 140 L 135 186 L 147 182 Z"
                                    fill={armsVis.fill}
                                    fillOpacity={armsVis.fillOpacity}
                                    stroke={armsVis.stroke}
                                    strokeWidth={armsVis.strokeWidth}
                                    strokeLinejoin="round"
                                />
                            </G>

                            {side === 'front' ? (
                                <>
                                    {/* Chest (Pectorals) */}
                                    <G onPress={() => handleSelectRegion('chest')}>
                                        <Path
                                            d="M 65 60 L 88 62 L 88 94 C 77 96 65 93 61 84 L 64 64 Z"
                                            fill={chestVis.fill}
                                            fillOpacity={chestVis.fillOpacity}
                                            stroke={chestVis.stroke}
                                            strokeWidth={chestVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                        <Path
                                            d="M 115 60 L 92 62 L 92 94 C 103 96 115 93 119 84 L 116 64 Z"
                                            fill={chestVis.fill}
                                            fillOpacity={chestVis.fillOpacity}
                                            stroke={chestVis.stroke}
                                            strokeWidth={chestVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                    </G>

                                    {/* Core (Abs & Obliques) */}
                                    <G onPress={() => handleSelectRegion('core')}>
                                        <Path
                                            d="M 61 95 L 71 100 L 72 162 L 64 156 Z"
                                            fill={coreVis.fill}
                                            fillOpacity={coreVis.fillOpacity}
                                            stroke={coreVis.stroke}
                                            strokeWidth={coreVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                        <Path
                                            d="M 119 95 L 109 100 L 108 162 L 116 156 Z"
                                            fill={coreVis.fill}
                                            fillOpacity={coreVis.fillOpacity}
                                            stroke={coreVis.stroke}
                                            strokeWidth={coreVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                        <Rect
                                            x={74}
                                            y={100}
                                            width={32}
                                            height={65}
                                            rx={7}
                                            fill={coreVis.fill}
                                            fillOpacity={coreVis.fillOpacity}
                                            stroke={coreVis.stroke}
                                            strokeWidth={coreVis.strokeWidth}
                                        />
                                    </G>

                                    {/* Pelvis Divider */}
                                    <Path
                                        d="M 65 168 L 115 168 L 104 185 L 76 185 Z"
                                        fill={NEUTRAL_BODY_FILL}
                                        stroke={NEUTRAL_BODY_STROKE}
                                        strokeWidth={1.2}
                                        strokeLinejoin="round"
                                    />

                                    {/* Legs (Quads + Calves) */}
                                    <G onPress={() => handleSelectRegion('legs')}>
                                        <Path
                                            d="M 64 176 L 87 188 L 84 252 L 61 248 Z"
                                            fill={legsVis.fill}
                                            fillOpacity={legsVis.fillOpacity}
                                            stroke={legsVis.stroke}
                                            strokeWidth={legsVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                        <Path
                                            d="M 116 176 L 93 188 L 96 252 L 119 248 Z"
                                            fill={legsVis.fill}
                                            fillOpacity={legsVis.fillOpacity}
                                            stroke={legsVis.stroke}
                                            strokeWidth={legsVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                        <Path
                                            d="M 63 257 L 83 257 L 80 322 L 66 322 Z"
                                            fill={legsVis.fill}
                                            fillOpacity={legsVis.fillOpacity}
                                            stroke={legsVis.stroke}
                                            strokeWidth={legsVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                        <Path
                                            d="M 117 257 L 97 257 L 100 322 L 114 322 Z"
                                            fill={legsVis.fill}
                                            fillOpacity={legsVis.fillOpacity}
                                            stroke={legsVis.stroke}
                                            strokeWidth={legsVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                    </G>
                                </>
                            ) : (
                                <>
                                    {/* Back (Traps + Lats + Lower Back) */}
                                    <G onPress={() => handleSelectRegion('back')}>
                                        <Path
                                            d="M 78 53 L 102 53 L 114 66 L 90 88 L 66 66 Z"
                                            fill={backVis.fill}
                                            fillOpacity={backVis.fillOpacity}
                                            stroke={backVis.stroke}
                                            strokeWidth={backVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                        <Path
                                            d="M 63 68 L 88 90 L 88 134 L 66 126 L 60 88 Z"
                                            fill={backVis.fill}
                                            fillOpacity={backVis.fillOpacity}
                                            stroke={backVis.stroke}
                                            strokeWidth={backVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                        <Path
                                            d="M 117 68 L 92 90 L 92 134 L 114 126 L 120 88 Z"
                                            fill={backVis.fill}
                                            fillOpacity={backVis.fillOpacity}
                                            stroke={backVis.stroke}
                                            strokeWidth={backVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                        <Path
                                            d="M 68 130 L 88 138 L 92 138 L 112 130 L 108 166 L 72 166 Z"
                                            fill={backVis.fill}
                                            fillOpacity={backVis.fillOpacity}
                                            stroke={backVis.stroke}
                                            strokeWidth={backVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                    </G>

                                    {/* Legs (Glutes + Hamstrings + Calves) */}
                                    <G onPress={() => handleSelectRegion('legs')}>
                                        <Path
                                            d="M 64 170 L 88 170 L 88 202 C 76 206 64 200 62 188 Z"
                                            fill={legsVis.fill}
                                            fillOpacity={legsVis.fillOpacity}
                                            stroke={legsVis.stroke}
                                            strokeWidth={legsVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                        <Path
                                            d="M 116 170 L 92 170 L 92 202 C 104 206 116 200 118 188 Z"
                                            fill={legsVis.fill}
                                            fillOpacity={legsVis.fillOpacity}
                                            stroke={legsVis.stroke}
                                            strokeWidth={legsVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                        <Path
                                            d="M 62 205 L 87 207 L 84 252 L 62 248 Z"
                                            fill={legsVis.fill}
                                            fillOpacity={legsVis.fillOpacity}
                                            stroke={legsVis.stroke}
                                            strokeWidth={legsVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                        <Path
                                            d="M 118 205 L 93 207 L 96 252 L 118 248 Z"
                                            fill={legsVis.fill}
                                            fillOpacity={legsVis.fillOpacity}
                                            stroke={legsVis.stroke}
                                            strokeWidth={legsVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                        <Path
                                            d="M 63 257 L 83 257 L 80 322 L 66 322 Z"
                                            fill={legsVis.fill}
                                            fillOpacity={legsVis.fillOpacity}
                                            stroke={legsVis.stroke}
                                            strokeWidth={legsVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                        <Path
                                            d="M 117 257 L 97 257 L 100 322 L 114 322 Z"
                                            fill={legsVis.fill}
                                            fillOpacity={legsVis.fillOpacity}
                                            stroke={legsVis.stroke}
                                            strokeWidth={legsVis.strokeWidth}
                                            strokeLinejoin="round"
                                        />
                                    </G>
                                </>
                            )}
                        </Svg>

                        <Text style={styles.viewCaption}>
                            {side === 'front' ? 'ANTERIOR (FRONT)' : 'POSTERIOR (BACK)'}
                        </Text>
                    </View>
                </View>

                {/* Tier Color Legend */}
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
                                {activeSummary.exerciseName ?? 'No strength sets logged'}
                            </Text>
                        </View>

                        {activeSummary.rank ? (
                            <View
                                style={[
                                    styles.tierPill,
                                    {
                                        backgroundColor: `${activeSummary.rank.tier.color}22`,
                                        borderColor: activeSummary.rank.tier.color,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.tierPillText,
                                        { color: activeSummary.rank.tier.color },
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
                        <Text style={styles.detailStats}>
                            Best Est. 1RM:{' '}
                            <Text style={styles.detailHighlight}>
                                {formatWeight(activeSummary.rank.estimated1RmKg, unit)}
                            </Text>{' '}
                            ({activeSummary.rank.bodyweightRatio}x BW)
                        </Text>
                    ) : (
                        <Text style={styles.detailStats}>
                            Log a strength exercise targeting{' '}
                            {activeSummary.label.toLowerCase()} to light up this region on
                            your body map.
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
        gap: 10,
    },
    ladderCol: {
        flex: 1.05,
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
        flex: 1,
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