import React from 'react';
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { MAX_EPLEY_RANK_REPS } from '../data/rankStandards';
import { LoadType, WeightUnit } from '../types';

const REST_PRESETS = [60, 90, 120, 180];
const DURATION_QUICK_PRESETS = [
    { label: '30s', mins: 0, secs: 30 },
    { label: '60s', mins: 1, secs: 0 },
    { label: '90s', mins: 1, secs: 30 },
    { label: '5m', mins: 5, secs: 0 },
    { label: '15m', mins: 15, secs: 0 },
    { label: '30m', mins: 30, secs: 0 },
];

function getWeightInputMeta(
    loadType: LoadType,
    isAssisted: boolean,
    unit: WeightUnit,
): { label: string; placeholder: string } {
    switch (loadType) {
        case 'dumbbell_single':
            return {
                label: `Weight per hand (${unit})`,
                placeholder: unit === 'lb' ? '55' : '25',
            };
        case 'bodyweight_plus':
            return isAssisted
                ? {
                    label: `Assisted Weight (${unit})`,
                    placeholder: unit === 'lb' ? '45' : '20',
                }
                : { label: `Added Weight (${unit})`, placeholder: '0' };
        case 'barbell':
        case 'machine':
        default:
            return {
                label: `Weight (${unit})`,
                placeholder: unit === 'lb' ? '225' : '100',
            };
    }
}

interface LogSetFormCardProps {
    isDurationMode: boolean;
    isCardioExercise: boolean;
    isBodyweightPlus: boolean;
    loadType: LoadType;
    unit: WeightUnit;
    weightInput: string;
    onChangeWeight: (val: string) => void;
    repsInput: string;
    onChangeReps: (val: string) => void;
    isAssisted: boolean;
    onChangeAssisted: (val: boolean) => void;
    minutesInput: string;
    onChangeMinutes: (val: string) => void;
    secondsInput: string;
    onChangeSeconds: (val: string) => void;
    addedDurationWeightInput: string;
    onChangeAddedDurationWeight: (val: string) => void;
    saving: boolean;
    onSubmitDuration: () => void;
    onSubmitStrength: () => void;
    onStartRestTimer: (seconds: number) => void;
}

export function LogSetFormCard({
                                   isDurationMode,
                                   isCardioExercise,
                                   isBodyweightPlus,
                                   loadType,
                                   unit,
                                   weightInput,
                                   onChangeWeight,
                                   repsInput,
                                   onChangeReps,
                                   isAssisted,
                                   onChangeAssisted,
                                   minutesInput,
                                   onChangeMinutes,
                                   secondsInput,
                                   onChangeSeconds,
                                   addedDurationWeightInput,
                                   onChangeAddedDurationWeight,
                                   saving,
                                   onSubmitDuration,
                                   onSubmitStrength,
                                   onStartRestTimer,
                               }: LogSetFormCardProps) {
    const weightFieldMeta = getWeightInputMeta(loadType, isAssisted, unit);
    const parsedRepsPreview = Number.parseInt(repsInput.trim(), 10);
    const showHighRepHint =
        !isDurationMode &&
        Number.isInteger(parsedRepsPreview) &&
        parsedRepsPreview > MAX_EPLEY_RANK_REPS;

    return (
        <View style={styles.card}>
            <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>
                    {isDurationMode ? 'LOG DURATION' : 'LOG SET'}
                </Text>

                {!isDurationMode && isBodyweightPlus && (
                    <View style={styles.assistToggle}>
                        <Pressable
                            style={[
                                styles.assistOption,
                                !isAssisted && styles.assistOptionActive,
                            ]}
                            onPress={() => onChangeAssisted(false)}
                        >
                            <Text
                                style={[
                                    styles.assistOptionText,
                                    !isAssisted &&
                                    styles.assistOptionTextActive,
                                ]}
                            >
                                + Added
                            </Text>
                        </Pressable>

                        <Pressable
                            style={[
                                styles.assistOption,
                                isAssisted && styles.assistOptionActive,
                            ]}
                            onPress={() => onChangeAssisted(true)}
                        >
                            <Text
                                style={[
                                    styles.assistOptionText,
                                    isAssisted && styles.assistOptionTextActive,
                                ]}
                            >
                                - Assisted
                            </Text>
                        </Pressable>
                    </View>
                )}
            </View>

            {isDurationMode ? (
                <>
                    <View style={styles.formRow}>
                        <View style={styles.inputCol}>
                            <Text style={styles.fieldLabel}>Minutes</Text>
                            <TextInput
                                style={styles.input}
                                value={minutesInput}
                                onChangeText={onChangeMinutes}
                                keyboardType="number-pad"
                                placeholder="1"
                                placeholderTextColor="#64748B"
                            />
                        </View>

                        <View style={styles.inputCol}>
                            <Text style={styles.fieldLabel}>Seconds</Text>
                            <TextInput
                                style={styles.input}
                                value={secondsInput}
                                onChangeText={onChangeSeconds}
                                keyboardType="number-pad"
                                placeholder="30"
                                placeholderTextColor="#64748B"
                            />
                        </View>
                    </View>

                    {!isCardioExercise && (
                        <View style={styles.inputCol}>
                            <Text style={styles.fieldLabel}>
                                Added Weight ({unit}, optional)
                            </Text>
                            <TextInput
                                style={styles.input}
                                value={addedDurationWeightInput}
                                onChangeText={onChangeAddedDurationWeight}
                                keyboardType="decimal-pad"
                                placeholder="0"
                                placeholderTextColor="#64748B"
                            />
                        </View>
                    )}

                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.durationPresets}
                    >
                        {DURATION_QUICK_PRESETS.map((preset) => (
                            <Pressable
                                key={preset.label}
                                style={styles.restChip}
                                onPress={() => {
                                    onChangeMinutes(
                                        preset.mins > 0
                                            ? String(preset.mins)
                                            : '',
                                    );
                                    onChangeSeconds(
                                        preset.secs > 0
                                            ? String(preset.secs)
                                            : '0',
                                    );
                                }}
                            >
                                <Text style={styles.restChipText}>
                                    {preset.label}
                                </Text>
                            </Pressable>
                        ))}
                    </ScrollView>

                    <Pressable
                        style={[
                            styles.primaryButton,
                            saving && styles.buttonDisabled,
                        ]}
                        onPress={onSubmitDuration}
                        disabled={saving}
                    >
                        <Text style={styles.primaryButtonText}>
                            {saving ? 'Saving...' : 'Log Duration'}
                        </Text>
                    </Pressable>
                </>
            ) : (
                <>
                    <View style={styles.formRow}>
                        <View style={styles.inputCol}>
                            <Text style={styles.fieldLabel}>
                                {weightFieldMeta.label}
                            </Text>
                            <TextInput
                                style={styles.input}
                                value={weightInput}
                                onChangeText={onChangeWeight}
                                keyboardType="decimal-pad"
                                placeholder={weightFieldMeta.placeholder}
                                placeholderTextColor="#64748B"
                            />
                        </View>

                        <View style={styles.inputCol}>
                            <Text style={styles.fieldLabel}>Reps</Text>
                            <TextInput
                                style={styles.input}
                                value={repsInput}
                                onChangeText={onChangeReps}
                                keyboardType="number-pad"
                                placeholder="5"
                                placeholderTextColor="#64748B"
                            />
                        </View>
                    </View>

                    {showHighRepHint && (
                        <Text style={styles.helperHint}>
                            Reps above {MAX_EPLEY_RANK_REPS} are capped at{' '}
                            {MAX_EPLEY_RANK_REPS} in Epley 1RM math.
                        </Text>
                    )}

                    <Pressable
                        style={[
                            styles.primaryButton,
                            saving && styles.buttonDisabled,
                        ]}
                        onPress={onSubmitStrength}
                        disabled={saving}
                    >
                        <Text style={styles.primaryButtonText}>
                            {saving ? 'Saving...' : 'Log Set'}
                        </Text>
                    </Pressable>
                </>
            )}

            <View style={styles.restRow}>
                <Text style={styles.restLabel}>Rest Timer:</Text>
                <View style={styles.restChips}>
                    {REST_PRESETS.map((seconds) => (
                        <Pressable
                            key={seconds}
                            style={styles.restChip}
                            onPress={() => onStartRestTimer(seconds)}
                        >
                            <Text style={styles.restChipText}>{seconds}s</Text>
                        </Pressable>
                    ))}
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: '#1E293B',
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: '#334155',
        gap: 10,
    },
    sectionHeaderRow: {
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
    assistToggle: {
        flexDirection: 'row',
        backgroundColor: '#0F172A',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 2,
    },
    assistOption: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
    },
    assistOptionActive: {
        backgroundColor: '#67C5AF22',
    },
    assistOptionText: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '700',
    },
    assistOptionTextActive: {
        color: '#67C5AF',
    },
    formRow: {
        flexDirection: 'row',
        gap: 10,
    },
    inputCol: {
        flex: 1,
        gap: 6,
    },
    fieldLabel: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '600',
    },
    input: {
        backgroundColor: '#0F172A',
        color: '#F8FAFC',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 16,
    },
    helperHint: {
        color: '#94A3B8',
        fontSize: 12,
    },
    durationPresets: {
        gap: 6,
    },
    primaryButton: {
        backgroundColor: '#67C5AF',
        borderRadius: 10,
        paddingVertical: 12,
        alignItems: 'center',
        marginTop: 2,
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    primaryButtonText: {
        color: '#0F172A',
        fontSize: 15,
        fontWeight: '800',
    },
    restRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 4,
        borderTopWidth: 1,
        borderTopColor: '#334155',
    },
    restLabel: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '700',
    },
    restChips: {
        flexDirection: 'row',
        gap: 6,
    },
    restChip: {
        backgroundColor: '#0F172A',
        borderWidth: 1,
        borderColor: '#334155',
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 5,
    },
    restChipText: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
    },
});