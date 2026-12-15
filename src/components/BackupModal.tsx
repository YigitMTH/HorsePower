import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
    Alert,
    Modal,
    Pressable,
    ScrollView,
    Share,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    BackupSummary,
    exportHorsePowerBackup,
    HorsePowerBackupV1,
    restoreHorsePowerBackup,
    validateBackupJson,
} from '../db/backup';
import { formatWeight } from '../utils/units';

interface BackupModalProps {
    visible: boolean;
    onRestored: () => Promise<void>;
    onClose: () => void;
}

export function BackupModal({
                                visible,
                                onRestored,
                                onClose,
                            }: BackupModalProps) {
    const insets = useSafeAreaInsets();

    const [exporting, setExporting] = useState(false);
    const [exportedJson, setExportedJson] = useState<string | null>(null);
    const [showRawExport, setShowRawExport] = useState(false);

    const [importInput, setImportInput] = useState('');
    const [validationError, setValidationError] = useState<string | null>(null);
    const [validatedPayload, setValidatedPayload] =
        useState<HorsePowerBackupV1 | null>(null);
    const [validatedSummary, setValidatedSummary] =
        useState<BackupSummary | null>(null);
    const [restoring, setRestoring] = useState(false);

    const handleExportShare = async () => {
        if (exporting) return;
        setExporting(true);
        try {
            const payload = await exportHorsePowerBackup();
            const json = JSON.stringify(payload, null, 2);
            setExportedJson(json);

            await Share.share({
                title: 'HorsePower Backup JSON',
                message: json,
            });
        } catch (err) {
            Alert.alert('Export Failed', String(err));
        } finally {
            setExporting(false);
        }
    };

    const handleGeneratePreview = async () => {
        if (exporting) return;
        setExporting(true);
        try {
            const payload = await exportHorsePowerBackup();
            setExportedJson(JSON.stringify(payload, null, 2));
            setShowRawExport(true);
        } catch (err) {
            Alert.alert('Export Failed', String(err));
        } finally {
            setExporting(false);
        }
    };

    const handleValidateImport = () => {
        const result = validateBackupJson(importInput);
        if (!result.ok) {
            setValidationError(result.error);
            setValidatedPayload(null);
            setValidatedSummary(null);
            return;
        }
        setValidationError(null);
        setValidatedPayload(result.payload);
        setValidatedSummary(result.summary);
    };

    const confirmAtomicRestore = () => {
        if (!validatedPayload || !validatedSummary || restoring) return;

        Alert.alert(
            'Replace Local Data?',
            `This will atomically replace your current database with ${validatedSummary.setsCount} sets, ${validatedSummary.templatesCount} templates, and ${validatedSummary.bodyMetricsCount} weigh-ins.`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Restore Backup',
                    style: 'destructive',
                    onPress: async () => {
                        setRestoring(true);
                        try {
                            await restoreHorsePowerBackup(validatedPayload);
                            await onRestored();
                            setImportInput('');
                            setValidatedPayload(null);
                            setValidatedSummary(null);
                            setValidationError(null);
                            Alert.alert(
                                'Restore Complete',
                                'Your HorsePower data has been restored.',
                            );
                            onClose();
                        } catch (err) {
                            Alert.alert(
                                'Restore Rolled Back',
                                `No data was lost. Error: ${String(err)}`,
                            );
                        } finally {
                            setRestoring(false);
                        }
                    },
                },
            ],
        );
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            onRequestClose={onClose}
            statusBarTranslucent
        >
            <View
                style={[
                    styles.container,
                    {
                        paddingTop: insets.top + 10,
                        paddingBottom: Math.max(insets.bottom, 14),
                    },
                ]}
            >
                <View style={styles.header}>
                    <View>
                        <Text style={styles.title}>Offline JSON Backup</Text>
                        <Text style={styles.subtitle}>
                            Slug-mapped · Atomic SQLite restore
                        </Text>
                    </View>

                    <Pressable
                        style={styles.closeButton}
                        onPress={onClose}
                        hitSlop={8}
                    >
                        <Ionicons name="close" size={20} color="#CBD5E1" />
                    </Pressable>
                </View>

                <ScrollView
                    contentContainerStyle={styles.scroll}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* Export Card */}
                    <View style={styles.card}>
                        <Text style={styles.sectionTitle}>EXPORT BACKUP</Text>
                        <Text style={styles.bodyText}>
                            Exports your profile, bodyweight history, custom
                            exercises, archived flags, workout sets, templates,
                            and calendar overrides as portable JSON.
                        </Text>

                        <View style={styles.btnRow}>
                            <Pressable
                                style={[
                                    styles.primaryBtn,
                                    { flex: 1 },
                                    exporting && styles.buttonDisabled,
                                ]}
                                onPress={handleExportShare}
                                disabled={exporting}
                            >
                                <Ionicons
                                    name="share-outline"
                                    size={16}
                                    color="#0F172A"
                                />
                                <Text style={styles.primaryBtnText}>
                                    {exporting ? 'Preparing...' : 'Share JSON'}
                                </Text>
                            </Pressable>

                            <Pressable
                                style={styles.secondaryBtn}
                                onPress={
                                    exportedJson
                                        ? () => setShowRawExport((v) => !v)
                                        : handleGeneratePreview
                                }
                            >
                                <Text style={styles.secondaryBtnText}>
                                    {showRawExport ? 'Hide Raw' : 'View Raw'}
                                </Text>
                            </Pressable>
                        </View>

                        {showRawExport && exportedJson && (
                            <TextInput
                                style={styles.rawBox}
                                value={exportedJson}
                                multiline
                                editable={false}
                                selectTextOnFocus
                            />
                        )}
                    </View>

                    {/* Import Card */}
                    <View style={styles.card}>
                        <Text style={styles.sectionTitle}>IMPORT & RESTORE</Text>
                        <Text style={styles.bodyText}>
                            Paste a HorsePower backup JSON below. We validate
                            every slug and field before touching your local
                            database.
                        </Text>

                        <TextInput
                            style={styles.importInput}
                            value={importInput}
                            onChangeText={(text) => {
                                setImportInput(text);
                                setValidatedPayload(null);
                                setValidatedSummary(null);
                                setValidationError(null);
                            }}
                            placeholder='{"app":"HorsePower","schemaVersion":1,...}'
                            placeholderTextColor="#64748B"
                            multiline
                            textAlignVertical="top"
                            autoCorrect={false}
                            autoCapitalize="none"
                        />

                        <Pressable
                            style={styles.validateBtn}
                            onPress={handleValidateImport}
                        >
                            <Ionicons
                                name="shield-checkmark-outline"
                                size={16}
                                color="#67C5AF"
                            />
                            <Text style={styles.validateBtnText}>
                                Validate Backup JSON
                            </Text>
                        </Pressable>

                        {validationError && (
                            <View style={styles.errorBox}>
                                <Text style={styles.errorText}>
                                    {validationError}
                                </Text>
                            </View>
                        )}

                        {validatedSummary && (
                            <View style={styles.previewBox}>
                                <Text style={styles.previewTitle}>
                                    Backup Verified — Ready to Restore
                                </Text>
                                <Text style={styles.previewMeta}>
                                    Profile:{' '}
                                    {formatWeight(
                                        validatedSummary.bodyweightKg,
                                        validatedSummary.unit,
                                    )}{' '}
                                    · {validatedSummary.gender} ·{' '}
                                    {validatedSummary.unit}
                                </Text>
                                <Text style={styles.previewMeta}>
                                    Sets: {validatedSummary.setsCount} ·
                                    Weigh-ins:{' '}
                                    {validatedSummary.bodyMetricsCount} ·
                                    Templates: {validatedSummary.templatesCount}
                                </Text>
                                <Text style={styles.previewMeta}>
                                    Custom Exercises:{' '}
                                    {validatedSummary.customExercisesCount} ·
                                    Calendar Overrides:{' '}
                                    {validatedSummary.overridesCount}
                                </Text>

                                <Pressable
                                    style={[
                                        styles.restoreDangerBtn,
                                        restoring && styles.buttonDisabled,
                                    ]}
                                    onPress={confirmAtomicRestore}
                                    disabled={restoring}
                                >
                                    <Text style={styles.restoreDangerText}>
                                        {restoring
                                            ? 'Restoring...'
                                            : 'Restore & Replace Local Data'}
                                    </Text>
                                </Pressable>
                            </View>
                        )}
                    </View>
                </ScrollView>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0F172A',
        paddingHorizontal: 16,
        gap: 12,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    title: {
        color: '#F8FAFC',
        fontSize: 22,
        fontWeight: '800',
        letterSpacing: -0.4,
    },
    subtitle: {
        color: '#94A3B8',
        fontSize: 12,
        marginTop: 2,
    },
    closeButton: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: '#1E293B',
        borderWidth: 1,
        borderColor: '#334155',
        alignItems: 'center',
        justifyContent: 'center',
    },
    scroll: {
        gap: 14,
        paddingBottom: 24,
    },
    card: {
        backgroundColor: '#1E293B',
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: '#334155',
        gap: 10,
    },
    sectionTitle: {
        color: '#CBD5E1',
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 0.8,
    },
    bodyText: {
        color: '#94A3B8',
        fontSize: 13,
        lineHeight: 18,
    },
    btnRow: {
        flexDirection: 'row',
        gap: 8,
    },
    primaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: '#67C5AF',
        borderRadius: 10,
        paddingVertical: 11,
        paddingHorizontal: 14,
    },
    primaryBtnText: {
        color: '#0F172A',
        fontSize: 14,
        fontWeight: '800',
    },
    secondaryBtn: {
        backgroundColor: '#0F172A',
        borderWidth: 1,
        borderColor: '#334155',
        borderRadius: 10,
        paddingVertical: 11,
        paddingHorizontal: 14,
        justifyContent: 'center',
    },
    secondaryBtnText: {
        color: '#CBD5E1',
        fontSize: 13,
        fontWeight: '700',
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    rawBox: {
        backgroundColor: '#0F172A',
        color: '#94A3B8',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 10,
        fontSize: 11,
        maxHeight: 170,
        fontFamily: 'monospace',
    },
    importInput: {
        backgroundColor: '#0F172A',
        color: '#F8FAFC',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 10,
        fontSize: 12,
        minHeight: 110,
        maxHeight: 180,
        fontFamily: 'monospace',
    },
    validateBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: '#67C5AF22',
        borderWidth: 1,
        borderColor: '#67C5AF66',
        borderRadius: 10,
        paddingVertical: 11,
    },
    validateBtnText: {
        color: '#67C5AF',
        fontSize: 13,
        fontWeight: '800',
    },
    errorBox: {
        backgroundColor: '#F43F5E1A',
        borderWidth: 1,
        borderColor: '#F43F5E66',
        borderRadius: 10,
        padding: 10,
    },
    errorText: {
        color: '#FDA4AF',
        fontSize: 12,
        fontWeight: '600',
    },
    previewBox: {
        backgroundColor: '#0F172A',
        borderWidth: 1,
        borderColor: '#67C5AF66',
        borderRadius: 12,
        padding: 12,
        gap: 6,
    },
    previewTitle: {
        color: '#67C5AF',
        fontSize: 13,
        fontWeight: '800',
    },
    previewMeta: {
        color: '#CBD5E1',
        fontSize: 12,
    },
    restoreDangerBtn: {
        backgroundColor: '#F43F5E',
        borderRadius: 10,
        paddingVertical: 11,
        alignItems: 'center',
        marginTop: 6,
    },
    restoreDangerText: {
        color: '#F8FAFC',
        fontSize: 13,
        fontWeight: '800',
    },
});