import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
    CalendarDayStatus,
    ResolvedCalendarDay,
} from '../engine/calendarEngine';

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const STATUS_DOT_COLOR: Record<CalendarDayStatus, string | null> = {
    completed: '#67C5AF',
    planned: '#60A5FA',
    rest: '#A78BFA',
    missed: '#F43F5E',
    cancelled: '#64748B',
    empty: null,
};

interface MonthlyCalendarProps {
    year: number;
    monthIndex: number;
    cells: ResolvedCalendarDay[];
    selectedDateKey: string | null;
    isCurrentMonth: boolean;
    onPrevMonth: () => void;
    onNextMonth: () => void;
    onJumpToday: () => void;
    onSelectDay: (day: ResolvedCalendarDay) => void;
}

export function MonthlyCalendar({
                                    year,
                                    monthIndex,
                                    cells,
                                    selectedDateKey,
                                    isCurrentMonth,
                                    onPrevMonth,
                                    onNextMonth,
                                    onJumpToday,
                                    onSelectDay,
                                }: MonthlyCalendarProps) {
    const monthTitle = useMemo(() => {
        const date = new Date(year, monthIndex, 1, 12, 0, 0);
        return date.toLocaleString(undefined, {
            month: 'long',
            year: 'numeric',
        });
    }, [year, monthIndex]);

    const weeks = useMemo(() => {
        const rows: ResolvedCalendarDay[][] = [];
        for (let i = 0; i < cells.length; i += 7) {
            rows.push(cells.slice(i, i + 7));
        }
        return rows;
    }, [cells]);

    return (
        <View style={styles.card}>
            {/* Month Navigation Header */}
            <View style={styles.headerRow}>
                <Pressable
                    style={styles.navBtn}
                    onPress={onPrevMonth}
                    hitSlop={6}
                >
                    <Ionicons name="chevron-back" size={18} color="#CBD5E1" />
                </Pressable>

                <View style={styles.titleCenter}>
                    <Text style={styles.monthTitle}>{monthTitle}</Text>
                    {!isCurrentMonth && (
                        <Pressable
                            style={styles.todayChip}
                            onPress={onJumpToday}
                            hitSlop={4}
                        >
                            <Text style={styles.todayChipText}>Today</Text>
                        </Pressable>
                    )}
                </View>

                <Pressable
                    style={styles.navBtn}
                    onPress={onNextMonth}
                    hitSlop={6}
                >
                    <Ionicons
                        name="chevron-forward"
                        size={18}
                        color="#CBD5E1"
                    />
                </Pressable>
            </View>

            {/* Weekday Labels */}
            <View style={styles.weekdayRow}>
                {WEEKDAY_HEADERS.map((label) => (
                    <Text key={label} style={styles.weekdayText}>
                        {label}
                    </Text>
                ))}
            </View>

            {/* 7-Column Calendar Rows */}
            <View style={styles.grid}>
                {weeks.map((week, rowIdx) => (
                    <View key={`week-${rowIdx}`} style={styles.weekRow}>
                        {week.map((day) => {
                            const isSelected = selectedDateKey === day.dateKey;
                            const dotColor = STATUS_DOT_COLOR[day.status];
                            const isCompleted = day.status === 'completed';
                            const isMissed = day.status === 'missed';
                            const isRest = day.status === 'rest';
                            const isCancelled = day.status === 'cancelled';

                            return (
                                <Pressable
                                    key={day.dateKey}
                                    style={[
                                        styles.cell,
                                        !day.inCurrentMonth &&
                                        styles.cellOutside,
                                        isCompleted && styles.cellCompleted,
                                        isMissed && styles.cellMissed,
                                        isRest && styles.cellRest,
                                        day.isToday && styles.cellToday,
                                        isSelected && styles.cellSelected,
                                    ]}
                                    onPress={() => onSelectDay(day)}
                                >
                                    {day.hasOverride && (
                                        <View style={styles.overrideCorner} />
                                    )}

                                    <Text
                                        style={[
                                            styles.dayNum,
                                            !day.inCurrentMonth &&
                                            styles.dayNumOutside,
                                            isCompleted &&
                                            styles.dayNumCompleted,
                                            isMissed && styles.dayNumMissed,
                                            isCancelled &&
                                            styles.dayNumCancelled,
                                            day.isToday && styles.dayNumToday,
                                            isSelected && styles.dayNumSelected,
                                        ]}
                                    >
                                        {day.dayNumber}
                                    </Text>

                                    <View style={styles.dotSlot}>
                                        {dotColor ? (
                                            <View
                                                style={[
                                                    styles.statusDot,
                                                    {
                                                        backgroundColor:
                                                        dotColor,
                                                    },
                                                ]}
                                            />
                                        ) : null}
                                    </View>
                                </Pressable>
                            );
                        })}
                    </View>
                ))}
            </View>

            {/* Compact Status Legend */}
            <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                    <View
                        style={[
                            styles.legendDot,
                            { backgroundColor: '#67C5AF' },
                        ]}
                    />
                    <Text style={styles.legendText}>Done</Text>
                </View>

                <View style={styles.legendItem}>
                    <View
                        style={[
                            styles.legendDot,
                            { backgroundColor: '#60A5FA' },
                        ]}
                    />
                    <Text style={styles.legendText}>Plan</Text>
                </View>

                <View style={styles.legendItem}>
                    <View
                        style={[
                            styles.legendDot,
                            { backgroundColor: '#A78BFA' },
                        ]}
                    />
                    <Text style={styles.legendText}>Rest</Text>
                </View>

                <View style={styles.legendItem}>
                    <View
                        style={[
                            styles.legendDot,
                            { backgroundColor: '#F43F5E' },
                        ]}
                    />
                    <Text style={styles.legendText}>Missed</Text>
                </View>

                <View style={styles.legendItem}>
                    <View
                        style={[
                            styles.legendDot,
                            { backgroundColor: '#64748B' },
                        ]}
                    />
                    <Text style={styles.legendText}>Skip</Text>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: '#1E293B',
        borderRadius: 16,
        padding: 12,
        borderWidth: 1,
        borderColor: '#334155',
        gap: 10,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    navBtn: {
        width: 34,
        height: 34,
        borderRadius: 10,
        backgroundColor: '#0F172A',
        borderWidth: 1,
        borderColor: '#334155',
        alignItems: 'center',
        justifyContent: 'center',
    },
    titleCenter: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    monthTitle: {
        color: '#F8FAFC',
        fontSize: 16,
        fontWeight: '800',
    },
    todayChip: {
        backgroundColor: '#67C5AF22',
        borderWidth: 1,
        borderColor: '#67C5AF66',
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 2,
    },
    todayChipText: {
        color: '#67C5AF',
        fontSize: 11,
        fontWeight: '800',
    },
    weekdayRow: {
        flexDirection: 'row',
    },
    weekdayText: {
        flex: 1,
        textAlign: 'center',
        color: '#64748B',
        fontSize: 11,
        fontWeight: '700',
    },
    grid: {
        gap: 5,
    },
    weekRow: {
        flexDirection: 'row',
        gap: 5,
    },
    cell: {
        flex: 1,
        height: 44,
        borderRadius: 10,
        backgroundColor: '#0F172A',
        borderWidth: 1,
        borderColor: '#1E293B',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
        position: 'relative',
    },
    cellOutside: {
        opacity: 0.35,
    },
    cellCompleted: {
        backgroundColor: '#67C5AF22',
        borderColor: '#67C5AF55',
    },
    cellMissed: {
        backgroundColor: '#F43F5E18',
        borderColor: '#F43F5E44',
    },
    cellRest: {
        backgroundColor: '#A78BFA16',
        borderColor: '#A78BFA44',
    },
    cellToday: {
        borderColor: '#67C5AF',
        borderWidth: 1.5,
    },
    cellSelected: {
        borderColor: '#F8FAFC',
        borderWidth: 1.8,
        backgroundColor: '#162835',
    },
    overrideCorner: {
        position: 'absolute',
        top: 4,
        right: 4,
        width: 4,
        height: 4,
        borderRadius: 99,
        backgroundColor: '#F59E0B',
    },
    dayNum: {
        color: '#CBD5E1',
        fontSize: 13,
        fontWeight: '700',
    },
    dayNumOutside: {
        color: '#64748B',
    },
    dayNumCompleted: {
        color: '#F8FAFC',
        fontWeight: '800',
    },
    dayNumMissed: {
        color: '#FDA4AF',
    },
    dayNumCancelled: {
        color: '#64748B',
        textDecorationLine: 'line-through',
    },
    dayNumToday: {
        color: '#67C5AF',
        fontWeight: '800',
    },
    dayNumSelected: {
        color: '#F8FAFC',
        fontWeight: '800',
    },
    dotSlot: {
        height: 6,
        alignItems: 'center',
        justifyContent: 'center',
    },
    statusDot: {
        width: 5,
        height: 5,
        borderRadius: 99,
    },
    legendRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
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
        width: 7,
        height: 7,
        borderRadius: 99,
    },
    legendText: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: '700',
    },
});