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
import { ScreenShell } from '../components/ScreenShell';
import { useDockInset } from '../hooks/useDockInset';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { Gender } from '../types';

function parseDecimal(raw: string): number {
    const normalized = raw.trim().replace(',', '.');
    return Number.parseFloat(normalized);
}

export function ProfileScreen() {
    const profile = useWorkoutStore((s) => s.profile);
    const allSetsCount = useWorkoutStore((s) => s.allSets.length);
    const overallRank = useWorkoutStore((s) => s.overallRank);
    const updateBodyweight = useWorkoutStore((s) => s.updateBodyweight);
    const updateGender = useWorkoutStore((s) => s.updateGender);
    const { contentBottomPadding } = useDockInset();

    const [bodyweightInput, setBodyweightInput] = useState<string>('');
    const [savingBw, setSavingBw] = useState(false);

    useEffect(() => {
        if (profile) {
            setBodyweightInput(String(profile.bodyweightKg));
        }
    }, [profile?.bodyweightKg]);

    const handleSaveBodyweight = async () => {
        if (!profile || savingBw) return;
        const parsed = parseDecimal(bodyweightInput);

        if (!Number.isFinite(parsed) || parsed < 25 || parsed > 300) {
            Alert.alert(
                'Invalid Bodyweight',
                'Enter a bodyweight between 25 and 300 kg.',
            );
            return;
        }

        Keyboard.dismiss();
        setSavingBw(true);
        try {
            const updated = await updateBodyweight(parsed);
            setBodyweightInput(String(updated.bodyweightKg));
        } catch (err) {
            Alert.alert('Profile Update Failed', String(err));
        } finally {
            setSavingBw(false);
        }
    };

    const handleSelectGender = async (gender: Gender) => {
        if (!profile || profile.gender === gender) return;

        try {
            await updateGender(gender);
        } catch (err) {
            Alert.alert('Profile Update Failed', String(err));
        }
    };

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
                        Bodyweight, Rank Standards & Local Data
                    </Text>
                </View>

                {/* Athlete Profile Settings */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>ATHLETE SETTINGS</Text>

                    <View style={styles.fieldGroup}>
                        <Text style={styles.fieldLabel}>Current Bodyweight (kg)</Text>
                        <View style={styles.bwControl}>
                            <TextInput
                                style={styles.bwInput}
                                value={bodyweightInput}
                                onChangeText={setBodyweightInput}
                                keyboardType="decimal-pad"
                                placeholder="80"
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
                                    {savingBw ? '...' : 'Save'}
                                </Text>
                            </Pressable>
                        </View>
                        <Text style={styles.helperText}>
                            New sets save your current bodyweight as a snapshot; historical
                            PRs keep the bodyweight you weighed when you lifted them.
                        </Text>
                    </View>

                    <View style={styles.fieldGroup}>
                        <Text style={styles.fieldLabel}>Rank Standard</Text>
                        <View style={styles.genderRow}>
                            <Pressable
                                style={[
                                    styles.genderButton,
                                    profile?.gender === 'male' &&
                                    styles.genderButtonMaleActive,
                                ]}
                                onPress={() => handleSelectGender('male')}
                            >
                                <Text
                                    style={[
                                        styles.genderText,
                                        profile?.gender === 'male' &&
                                        styles.genderTextMale,
                                    ]}
                                >
                                    𐂅 Male
                                </Text>
                            </Pressable>

                            <Pressable
                                style={[
                                    styles.genderButton,
                                    profile?.gender === 'female' &&
                                    styles.genderButtonFemaleActive,
                                ]}
                                onPress={() => handleSelectGender('female')}
                            >
                                <Text
                                    style={[
                                        styles.genderText,
                                        profile?.gender === 'female' &&
                                        styles.genderTextFemale,
                                    ]}
                                >
                                    𐂄 Female
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                </View>

                {/* Quick Stats */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>LOCAL SUMMARY</Text>
                    <View style={styles.statsRow}>
                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>{allSetsCount}</Text>
                            <Text style={styles.statLabel}>Sets Logged</Text>
                        </View>

                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>
                                {overallRank.filledSlotsCount}/{overallRank.totalSlotsCount}
                            </Text>
                            <Text style={styles.statLabel}>Patterns</Text>
                        </View>

                        <View style={styles.statBox}>
                            <Text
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

                {/* Upcoming Phase 2/3 Utilities */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>UPCOMING IN v0.2.0</Text>
                    <Text style={styles.upcomingItem}>
                        • kg / lb display toggle (SQLite & engine stay pure kg)
                    </Text>
                    <Text style={styles.upcomingItem}>
                        • Bodyweight history log (body_metrics)
                    </Text>
                    <Text style={styles.upcomingItem}>
                        • Custom exercise creator & archive manager
                    </Text>
                    <Text style={styles.upcomingItem}>
                        • Offline JSON Export / Import backup
                    </Text>
                </View>
            </ScrollView>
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
    sectionTitle: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 0.8,
    },
    fieldGroup: {
        gap: 6,
    },
    fieldLabel: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '600',
    },
    bwControl: {
        flexDirection: 'row',
        gap: 8,
    },
    bwInput: {
        flex: 1,
        backgroundColor: '#0F172A',
        color: '#F8FAFC',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 16,
    },
    saveButton: {
        backgroundColor: '#67C5AF',
        borderRadius: 10,
        paddingHorizontal: 18,
        justifyContent: 'center',
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    saveButtonText: {
        color: '#0F172A',
        fontWeight: '800',
        fontSize: 14,
    },
    helperText: {
        color: '#64748B',
        fontSize: 12,
        lineHeight: 17,
    },
    genderRow: {
        flexDirection: 'row',
        gap: 8,
    },
    genderButton: {
        flex: 1,
        backgroundColor: '#0F172A',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        paddingVertical: 11,
        alignItems: 'center',
    },
    genderButtonMaleActive: {
        borderColor: '#60A5FA',
        backgroundColor: '#60A5FA22',
    },
    genderButtonFemaleActive: {
        borderColor: '#F472B6',
        backgroundColor: '#F472B622',
    },
    genderText: {
        color: '#94A3B8',
        fontSize: 14,
        fontWeight: '700',
    },
    genderTextMale: {
        color: '#60A5FA',
    },
    genderTextFemale: {
        color: '#F472B6',
    },
    statsRow: {
        flexDirection: 'row',
        gap: 8,
    },
    statBox: {
        flex: 1,
        backgroundColor: '#0F172A',
        borderRadius: 12,
        paddingVertical: 12,
        paddingHorizontal: 8,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#334155',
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
    upcomingItem: {
        color: '#94A3B8',
        fontSize: 13,
        lineHeight: 19,
    },
});