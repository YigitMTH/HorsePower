import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import {
    Alert,
    Modal,
    Pressable,
    ScrollView,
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
import { toLocalDateKey } from '../db/database';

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
    const [lastExportFile, setLastExportFile] = useState<string | null>(null);

    const [pickingFile, setPickingFile] = useState(false);
    const [pickedFileName, setPickedFileName] = useState<string | null>(null);
    const [showPasteFallback, setShowPasteFallback] = useState(false);
    const [importInput, setImportInput] = useState('');

    const [validationError, setValidationError] = useState<string | null>(null);
    const [validatedPayload, setValidatedPayload] =
        useState<HorsePowerBackupV1 | null>(null);
    const [validatedSummary, setValidatedSummary] =
        useState<BackupSummary | null>(null);
    const [restoring, setRestoring] = useState(false);
    useEffect(() => {
        if (!visible) {
            setImportInput('');
            setPickedFileName(null);
            setShowPasteFallback(false);
            setValidationError(null);
            setValidatedPayload(null);
            setValidatedSummary(null);
        }
    }, [visible]);

    const applyValidation = (rawJson: string, sourceLabel?: string) => {
        const result = validateBackupJson(rawJson);
        if (!result.ok) {
            setValidationError(result.error);
            setValidatedPayload(null);
            setValidatedSummary(null);
            return;
        }
        setValidationError(null);
        setValidatedPayload(result.payload);
        setValidatedSummary(result.summary);
        if (sourceLabel) {
            setPickedFileName(sourceLabel);
        }
    };

    const handleExportFile = async () => {
        if (exporting) return;
        setExporting(true);
        try {
            const payload = await exportHorsePowerBackup();
            const json = JSON.stringify(payload, null, 2);
            const dateStamp = toLocalDateKey();
            const fileName = `horsepower-backup-${dateStamp}.json`;

            const file = new File(Paths.cache, fileName);
            file.create({ overwrite: true });
            file.write(json);
            setLastExportFile(fileName);

            const canShare = await Sharing.isAvailableAsync();
            if (!canShare) {
                Alert.alert(
                    'Sharing Unavailable',
                    `Saved ${fileName} to cache, but file sharing is not available on this device.`,
                );
                return;
            }

            await Sharing.shareAsync(file.uri, {
                mimeType: 'application/json',
                dialogTitle: 'Export HorsePower Backup',
                UTI: 'public.json',
            });
        } catch (err) {
            Alert.alert('Export Failed', String(err));
        } finally {
            setExporting(false);
        }
    };

    const handlePickBackupFile = async () => {
        if (pickingFile) return;
        setPickingFile(true);
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: ['application/json', 'text/plain', '*/*'],
                copyToCacheDirectory: true,
                multiple: false,
            });

            if (result.canceled || !result.assets || result.assets.length === 0) {
                return;
            }

            const asset = result.assets[0];
            const pickedFile = new File(asset.uri);
            const content = await pickedFile.text();
            applyValidation(content, asset.name || 'backup.json');
        } catch (err) {
            setValidationError(`Could not read file: ${String(err)}`);
            setValidatedPayload(null);
            setValidatedSummary(null);
        } finally {
            setPickingFile(false);
        }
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
                            setPickedFileName(null);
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
                            Portable .json file · Atomic SQLite restore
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
                    {/* Export .json File Card */}
                    <View style={styles.card}>
                        <Text style={styles.sectionTitle}>EXPORT .JSON FILE</Text>
                        <Text style={styles.bodyText}>
                            Saves your profile, bodyweight history, custom
                            exercises, archived flags, workout sets, templates,
                            and calendar overrides into a portable .json file.
                        </Text>

                        <Pressable
                            style={[
                                styles.primaryBtn,
                                exporting && styles.buttonDisabled,
                            ]}
                            onPress={handleExportFile}
                            disabled={exporting}
                        >
                            <Ionicons
                                name="download-outline"
                                size={17}
                                color="#0F172A"
                            />
                            <Text style={styles.primaryBtnText}>
                                {exporting
                                    ? 'Preparing .json...'
                                    : 'Export .json Backup'}
                            </Text>
                        </Pressable>

                        {lastExportFile && (
                            <Text style={styles.fileHint}>
                                Last exported: {lastExportFile}
                            </Text>
                        )}
                    </View>

                    {/* Import .json File Card */}
                    <View style={styles.card}>
                        <View style={styles.cardHeaderRow}>
                            <Text style={styles.sectionTitle}>
                                IMPORT & RESTORE
                            </Text>

                            <Pressable
                                onPress={() =>
                                    setShowPasteFallback((v) => !v)
                                }
                                hitSlop={6}
                            >
                                <Text style={styles.linkText}>
                                    {showPasteFallback
                                        ? 'Hide Paste'
                                        : 'Paste JSON'}
                                </Text>
                            </Pressable>
                        </View>

                        <Text style={styles.bodyText}>
                            Select a HorsePower .json backup file from your
                            device. Every slug, date, and value is validated
                            before touching SQLite.
                        </Text>

                        <Pressable
                            style={[
                                styles.validateBtn,
                                pickingFile && styles.buttonDisabled,
                            ]}
                            onPress={handlePickBackupFile}
                            disabled={pickingFile}
                        >
                            <Ionicons
                                name="folder-open-outline"
                                size={17}
                                color="#67C5AF"
                            />
                            <Text style={styles.validateBtnText}>
                                {pickingFile
                                    ? 'Reading File...'
                                    : 'Select .json Backup File'}
                            </Text>
                        </Pressable>

                        {showPasteFallback && (
                            <View style={styles.pasteBox}>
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
                                    style={styles.secondaryBtn}
                                    onPress={() =>
                                        applyValidation(
                                            importInput,
                                            'Pasted JSON',
                                        )
                                    }
                                >
                                    <Text style={styles.secondaryBtnText}>
                                        Validate Pasted JSON
                                    </Text>
                                </Pressable>
                            </View>
                        )}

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
                                    Backup Verified
                                    {pickedFileName
                                        ? ` · ${pickedFileName}`
                                        : ''}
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
    bodyText: {
        color: '#94A3B8',
        fontSize: 13,
        lineHeight: 18,
    },
    fileHint: {
        color: '#64748B',
        fontSize: 11,
        fontWeight: '600',
    },
    primaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        backgroundColor: '#67C5AF',
        borderRadius: 10,
        paddingVertical: 12,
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
        paddingVertical: 10,
        alignItems: 'center',
    },
    secondaryBtnText: {
        color: '#CBD5E1',
        fontSize: 13,
        fontWeight: '700',
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    pasteBox: {
        gap: 8,
    },
    importInput: {
        backgroundColor: '#0F172A',
        color: '#F8FAFC',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#334155',
        padding: 10,
        fontSize: 12,
        minHeight: 100,
        maxHeight: 160,
        fontFamily: 'monospace',
    },
    validateBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        backgroundColor: '#67C5AF22',
        borderWidth: 1,
        borderColor: '#67C5AF66',
        borderRadius: 10,
        paddingVertical: 12,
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