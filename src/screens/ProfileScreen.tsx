import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
    Alert,
    Keyboard,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { BackupModal } from '../components/BackupModal';
import { ExerciseManagerModal } from '../components/ExerciseManagerModal';
import { ScreenShell } from '../components/ScreenShell';
import { toLocalDateKey } from '../db/database';
import { parseCalendarDateKey } from '../engine/calendarEngine';
import { useDockInset } from '../hooks/useDockInset';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { BodyMetric, Gender, WeightUnit } from '../types';
import {
    formatWeight,
    toCanonicalKg,
    toDisplayWeight,
} from '../utils/units';

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isValidCalendarDateKey(raw: string): boolean {
    if (!DATE_KEY_REGEX.test(raw)) return false;
    const [y, m, d] = raw.split('-').map((n) => Number.parseInt(n, 10));
    const date = new Date(y, m - 1, d, 12, 0, 0);
    return (
        date.getFullYear() === y &&
        date.getMonth() === m - 1 &&
        date.getDate() === d
    );
}

function parseDecimal(raw: string): number {
    return Number.parseFloat(raw.trim().replace(',', '.'));
}

function formatMetricDate(dateKey: string): string {
    const date = parseCalendarDateKey(dateKey);
    return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

function formatWeightDelta(deltaKg: number, unit: WeightUnit): string {
    const absDisplay = toDisplayWeight(Math.abs(deltaKg), unit);
    if (absDisplay === 0) return '±0';
    const sign = deltaKg > 0 ? '+' : '-';
    return `${sign}${absDisplay} ${unit}`;
}

export function ProfileScreen() {
    const profile = useWorkoutStore((s) => s.profile);
    const allSets = useWorkoutStore((s) => s.allSets);
    const allExercises = useWorkoutStore((s) => s.allExercises);
    const bodyMetrics = useWorkoutStore((s) => s.bodyMetrics);
    const overallRank = useWorkoutStore((s) => s.overallRank);

    const logBodyweight = useWorkoutStore((s) => s.logBodyweight);
    const deleteBodyMetric = useWorkoutStore((s) => s.deleteBodyMetric);
    const updateGender = useWorkoutStore((s) => s.updateGender);
    const updateUnit = useWorkoutStore((s) => s.updateUnit);
    const createCustomExercise = useWorkoutStore((s) => s.createCustomExercise);
    const setExerciseArchived = useWorkoutStore((s) => s.setExerciseArchived);
    const hydrate = useWorkoutStore((s) => s.hydrate);

    const { contentBottomPadding } = useDockInset();

    const unit: WeightUnit = profile?.unit ?? 'kg';

    const [bodyweightInput, setBodyweightInput] = useState<string>('');
    const [useCustomDate, setUseCustomDate] = useState<boolean>(false);
    const [dateInput, setDateInput] = useState<string>(toLocalDateKey());
    const [savingBw, setSavingBw] = useState<boolean>(false);
    const [showAllMetrics, setShowAllMetrics] = useState<boolean>(false);

    const [exerciseModalVisible, setExerciseModalVisible] = useState(false);
    const [backupModalVisible, setBackupModalVisible] = useState(false);

    useEffect(() => {
        if (profile) {
            setBodyweightInput(
                String(toDisplayWeight(profile.bodyweightKg, profile.unit)),
            );
        }
    }, [profile?.bodyweightKg, profile?.unit]);

    const handleToggleCustomDate = () => {
        setUseCustomDate((prev) => {
            const next = !prev;
            if (next) {
                setDateInput(toLocalDateKey());
            }
            return next;
        });
    };

    const handleSaveBodyweight = async () => {
        if (!profile || savingBw) return;

        const parsedDisplay = parseDecimal(bodyweightInput);
        if (!Number.isFinite(parsedDisplay) || parsedDisplay <= 0) {
            Alert.alert(
                'Invalid Bodyweight',
                `Enter a valid weight in ${unit}.`,
            );
            return;
        }

        const canonicalKg = toCanonicalKg(parsedDisplay, unit);
        if (canonicalKg < 20 || canonicalKg > 350) {
            Alert.alert(
                'Invalid Bodyweight',
                `Enter a bodyweight between ${formatWeight(20, unit)} and ${formatWeight(350, unit)}.`,
            );
            return;
        }

        let recordedAt: string | undefined;
        if (useCustomDate) {
            const trimmedDate = dateInput.trim();
            if (!isValidCalendarDateKey(trimmedDate)) {
                Alert.alert(
                    'Invalid Date',
                    'Enter a real calendar date in YYYY-MM-DD format (e.g. 2026-12-10).',
                );
                return;
            }
            recordedAt = `${trimmedDate}T12:00:00.000Z`;
        }

        setSavingBw(true);
        Keyboard.dismiss();
        try {
            await logBodyweight(canonicalKg, recordedAt);
            if (useCustomDate) {
                setUseCustomDate(false);
                setDateInput(toLocalDateKey());
            }
        } catch (err) {
            Alert.alert('Save Failed', String(err));
        } finally {
            setSavingBw(false);
        }
    };

    const confirmDeleteMetric = (metric: BodyMetric) => {
        if (bodyMetrics.length <= 1) return;

        Alert.alert(
            'Delete Weigh-In',
            `Remove ${formatWeight(metric.weightKg, unit)} from ${formatMetricDate(metric.dateKey)}?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await deleteBodyMetric(metric.id);
                        } catch (err) {
                            Alert.alert('Delete Failed', String(err));
                        }
                    },
                },
            ],
        );
    };

    const handleSwitchGender = async (nextGender: Gender) => {
        try {
            await updateGender(nextGender);
        } catch (err) {
            Alert.alert('Update Failed', String(err));
        }
    };

    const handleSwitchUnit = async (nextUnit: WeightUnit) => {
        try {
            await updateUnit(nextUnit);
        } catch (err) {
            Alert.alert('Update Failed', String(err));
        }
    };

    const customCount = allExercises.filter((e) => e.isCustom).length;
    const archivedCount = allExercises.filter((e) => e.isArchived).length;
    const visibleMetrics = showAllMetrics
        ? bodyMetrics
        : bodyMetrics.slice(0, 5);

    return (
        <ScreenShell>
            <ScrollView
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingBottom: contentBottomPadding },
                ]}
                keyboardShouldPersistTaps="handled"
            >
                <View style={styles.header}>
                    <Text style={styles.screenTitle}>Profile</Text>
                    <Text style={styles.subtitle}>
                        Units, Bodyweight History, Library & Offline Backup
                    </Text>
                </View>

                {/* Athlete Settings: Unit + Gender Standard */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>ATHLETE SETTINGS</Text>

                    <View style={styles.fieldGroup}>
                        <Text style={styles.fieldLabel}>Display Unit</Text>
                        <View style={styles.toggleRow}>
                            <Pressable
                                style={[
                                    styles.toggleButton,
                                    unit === 'kg' && styles.toggleButtonActive,
                                ]}
                                onPress={() => handleSwitchUnit('kg')}
                            >
                                <Text
                                    style={[
                                        styles.toggleButtonText,
                                        unit === 'kg' &&
                                        styles.toggleButtonTextActive,
                                    ]}
                                >
                                    Kilograms (kg)
                                </Text>
                            </Pressable>

                            <Pressable
                                style={[
                                    styles.toggleButton,
                                    unit === 'lb' && styles.toggleButtonActive,
                                ]}
                                onPress={() => handleSwitchUnit('lb')}
                            >
                                <Text
                                    style={[
                                        styles.toggleButtonText,
                                        unit === 'lb' &&
                                        styles.toggleButtonTextActive,
                                    ]}
                                >
                                    Pounds (lb)
                                </Text>
                            </Pressable>
                        </View>
                        <Text style={styles.helperText}>
                            All SQLite records and Epley rank math stay in pure
                            kg under the hood.
                        </Text>
                    </View>

                    <View style={styles.fieldGroup}>
                        <Text style={styles.fieldLabel}>Rank Standard</Text>
                        <View style={styles.toggleRow}>
                            <Pressable
                                style={[
                                    styles.toggleButton,
                                    profile?.gender === 'male' &&
                                    styles.toggleButtonActive,
                                ]}
                                onPress={() => handleSwitchGender('male')}
                            >
                                <Text
                                    style={[
                                        styles.toggleButtonText,
                                        profile?.gender === 'male' &&
                                        styles.toggleButtonTextActive,
                                    ]}
                                >
                                    Male
                                </Text>
                            </Pressable>

                            <Pressable
                                style={[
                                    styles.toggleButton,
                                    profile?.gender === 'female' &&
                                    styles.toggleButtonActive,
                                ]}
                                onPress={() => handleSwitchGender('female')}
                            >
                                <Text
                                    style={[
                                        styles.toggleButtonText,
                                        profile?.gender === 'female' &&
                                        styles.toggleButtonTextActive,
                                    ]}
                                >
                                    Female
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                </View>

                {/* Bodyweight & History Log (body_metrics) */}
                <View style={styles.card}>
                    <View style={styles.cardHeaderRow}>
                        <Text style={styles.sectionTitle}>
                            BODYWEIGHT LOG ({bodyMetrics.length})
                        </Text>

                        <Pressable onPress={handleToggleCustomDate} hitSlop={6}>
                            <Text style={styles.linkText}>
                                {useCustomDate ? 'Use Today' : 'Backfill Date'}
                            </Text>
                        </Pressable>
                    </View>

                    <View style={styles.bwRow}>
                        <TextInput
                            style={[styles.input, { flex: 1 }]}
                            value={bodyweightInput}
                            onChangeText={setBodyweightInput}
                            keyboardType="decimal-pad"
                            placeholder={unit === 'lb' ? '220' : '100'}
                            placeholderTextColor="#64748B"
                        />

                        <Pressable
                            style={[
                                styles.saveButton,
                                savingBw && styles.buttonDisabled,
                            ]}
                            onPress={handleSaveBodyweight}
                            disabled={savingBw}
                        >
                            <Text style={styles.saveButtonText}>
                                {savingBw ? '...' : `Log ${unit}`}
                            </Text>
                        </Pressable>
                    </View>

                    {useCustomDate && (
                        <View style={styles.customDateRow}>
                            <Text style={styles.fieldLabel}>
                                Date (YYYY-MM-DD)
                            </Text>
                            <TextInput
                                style={styles.input}
                                value={dateInput}
                                onChangeText={setDateInput}
                                placeholder="2026-12-10"
                                placeholderTextColor="#64748B"
                                autoCorrect={false}
                            />
                        </View>
                    )}

                    <Text style={styles.helperText}>
                        New sets snapshot your latest bodyweight; historical PRs
                        keep the bodyweight you weighed on that day.
                    </Text>

                    {visibleMetrics.length > 0 && (
                        <View style={styles.metricList}>
                            {visibleMetrics.map((metric, idx) => {
                                const prevMetric = bodyMetrics[idx + 1];
                                const deltaKg = prevMetric
                                    ? metric.weightKg - prevMetric.weightKg
                                    : null;

                                return (
                                    <View
                                        key={metric.id}
                                        style={styles.metricRow}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.metricWeight}>
                                                {formatWeight(
                                                    metric.weightKg,
                                                    unit,
                                                )}
                                                {idx === 0
                                                    ? '  ·  Current'
                                                    : ''}
                                            </Text>
                                            <Text style={styles.metricDate}>
                                                {formatMetricDate(
                                                    metric.dateKey,
                                                )}
                                            </Text>
                                        </View>

                                        {deltaKg !== null && (
                                            <Text
                                                style={[
                                                    styles.metricDelta,
                                                    deltaKg > 0 &&
                                                    styles.deltaUp,
                                                    deltaKg < 0 &&
                                                    styles.deltaDown,
                                                ]}
                                            >
                                                {formatWeightDelta(
                                                    deltaKg,
                                                    unit,
                                                )}
                                            </Text>
                                        )}

                                        {bodyMetrics.length > 1 && (
                                            <Pressable
                                                style={styles.deleteBtn}
                                                onPress={() =>
                                                    confirmDeleteMetric(metric)
                                                }
                                                hitSlop={6}
                                            >
                                                <Text
                                                    style={styles.deleteBtnText}
                                                >
                                                    ✕
                                                </Text>
                                            </Pressable>
                                        )}
                                    </View>
                                );
                            })}

                            {bodyMetrics.length > 5 && (
                                <Pressable
                                    style={styles.expandBtn}
                                    onPress={() =>
                                        setShowAllMetrics((v) => !v)
                                    }
                                >
                                    <Text style={styles.linkText}>
                                        {showAllMetrics
                                            ? 'Show Less'
                                            : `Show All (${bodyMetrics.length})`}
                                    </Text>
                                </Pressable>
                            )}
                        </View>
                    )}
                </View>

                {/* Local Summary */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>LOCAL SUMMARY</Text>
                    <View style={styles.statsGrid}>
                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>
                                {allSets.length}
                            </Text>
                            <Text style={styles.statLabel}>Sets Logged</Text>
                        </View>
                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>
                                {overallRank.filledSlotsCount}/
                                {overallRank.totalSlotsCount}
                            </Text>
                            <Text style={styles.statLabel}>Patterns</Text>
                        </View>
                        <View style={styles.statBox}>
                            <Text
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                style={[
                                    styles.statValue,
                                    { color: overallRank.effectiveRank.color },
                                ]}
                            >
                                {overallRank.isCapped ? '🔒 ' : ''}
                                {overallRank.effectiveRank.name}
                            </Text>
                            <Text style={styles.statLabel}>Overall</Text>
                        </View>
                    </View>
                </View>

                {/* Library & Offline Data Tools */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>
                        LIBRARY & LOCAL DATA
                    </Text>

                    <Pressable
                        style={styles.toolRow}
                        onPress={() => setExerciseModalVisible(true)}
                    >
                        <View style={styles.toolIconBox}>
                            <Ionicons
                                name="barbell-outline"
                                size={18}
                                color="#67C5AF"
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.toolTitle}>
                                Custom Exercises & Archive
                            </Text>
                            <Text style={styles.toolSub}>
                                {customCount} custom · {archivedCount} archived
                            </Text>
                        </View>
                        <Ionicons
                            name="chevron-forward"
                            size={18}
                            color="#64748B"
                        />
                    </Pressable>

                    <Pressable
                        style={styles.toolRow}
                        onPress={() => setBackupModalVisible(true)}
                    >
                        <View style={styles.toolIconBox}>
                            <Ionicons
                                name="cloud-download-outline"
                                size={18}
                                color="#60A5FA"
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.toolTitle}>
                                Offline JSON Export / Import
                            </Text>
                            <Text style={styles.toolSub}>
                                Portable .json file backup & atomic restore
                            </Text>
                        </View>
                        <Ionicons
                            name="chevron-forward"
                            size={18}
                            color="#64748B"
                        />
                    </Pressable>

                    <Text style={styles.versionFoot}>
                        HorsePower v0.2.1 · 100% Offline SQLite
                    </Text>
                </View>
            </ScrollView>

            <ExerciseManagerModal
                visible={exerciseModalVisible}
                allExercises={allExercises}
                onCreateExercise={createCustomExercise}
                onToggleArchive={setExerciseArchived}
                onClose={() => setExerciseModalVisible(false)}
            />

            <BackupModal
                visible={backupModalVisible}
                onRestored={hydrate}
                onClose={() => setBackupModalVisible(false)}
            />
        </ScreenShell>
    );
}

const styles = StyleSheet.create({
    scrollContent: {
        padding: 16,
        gap: 14,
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
    card: {
        backgroundColor: '#1E293B',
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: '#334155',
        gap: 12,
    },
    cardHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    sectionTitle: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 0.8,
    },
    linkText: {
        color: '#67C5AF',
        fontSize: 12,
        fontWeight: '700',
    },
    fieldGroup: {
        gap: 6,
    },
    fieldLabel: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '600',
    },
    bwRow: {
        flexDirection: 'row',
        gap: 8,
    },
    customDateRow: {
        gap: 6,
    },
    input: {
        backgroundColor: '#0F172A',
        color: '#F8FAFC',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 15,
    },
    saveButton: {
        backgroundColor: '#67C5AF',
        borderRadius: 10,
        paddingHorizontal: 16,
        justifyContent: 'center',
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    saveButtonText: {
        color: '#0F172A',
        fontSize: 14,
        fontWeight: '800',
    },
    helperText: {
        color: '#64748B',
        fontSize: 12,
        lineHeight: 17,
    },
    toggleRow: {
        flexDirection: 'row',
        gap: 8,
    },
    toggleButton: {
        flex: 1,
        backgroundColor: '#0F172A',
        borderWidth: 1,
        borderColor: '#334155',
        borderRadius: 10,
        paddingVertical: 11,
        alignItems: 'center',
    },
    toggleButtonActive: {
        backgroundColor: '#67C5AF22',
        borderColor: '#67C5AF',
    },
    toggleButtonText: {
        color: '#94A3B8',
        fontSize: 13,
        fontWeight: '700',
    },
    toggleButtonTextActive: {
        color: '#67C5AF',
    },
    metricList: {
        borderTopWidth: 1,
        borderTopColor: '#334155',
        paddingTop: 4,
    },
    metricRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#33415555',
        gap: 10,
    },
    metricWeight: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: '700',
    },
    metricDate: {
        color: '#64748B',
        fontSize: 11,
        marginTop: 1,
    },
    metricDelta: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '700',
    },
    deltaUp: {
        color: '#F59E0B',
    },
    deltaDown: {
        color: '#67C5AF',
    },
    deleteBtn: {
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderRadius: 7,
        backgroundColor: '#0F172A',
    },
    deleteBtnText: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '700',
    },
    expandBtn: {
        alignItems: 'center',
        paddingTop: 8,
    },
    statsGrid: {
        flexDirection: 'row',
        gap: 8,
    },
    statBox: {
        flex: 1,
        backgroundColor: '#0F172A',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 12,
        alignItems: 'center',
        gap: 4,
    },
    statValue: {
        color: '#F8FAFC',
        fontSize: 16,
        fontWeight: '800',
    },
    statLabel: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '600',
    },
    toolRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#0F172A',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 12,
        gap: 12,
    },
    toolIconBox: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: '#1E293B',
        alignItems: 'center',
        justifyContent: 'center',
    },
    toolTitle: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: '700',
    },
    toolSub: {
        color: '#94A3B8',
        fontSize: 12,
        marginTop: 1,
    },
    versionFoot: {
        color: '#64748B',
        fontSize: 11,
        textAlign: 'center',
        paddingTop: 2,
    },
});