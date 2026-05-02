import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors, FontSize, BorderRadius, Spacing } from '../theme';
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
function toDateStr(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export default function CalendarPicker({ selectedDate, onSelect, minDate }) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const minD = minDate ? new Date(minDate + 'T00:00:00') : today;
    const initDate = selectedDate ? new Date(selectedDate + 'T00:00:00') : today;
    const [viewYear, setViewYear] = useState(initDate.getFullYear());
    const [viewMonth, setViewMonth] = useState(initDate.getMonth()); // 0-indexed
    const prevMonth = () => {
        if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
        else setViewMonth(m => m - 1);
    };
    const nextMonth = () => {
        if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
        else setViewMonth(m => m + 1);
    };
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = Array(firstDay).fill(null).concat(
        Array.from({ length: daysInMonth }, (_, i) => i + 1)
    );
    while (cells.length % 7 !== 0) cells.push(null);
    return (
        <View style={styles.container}>
            {/* Month/Year navigation */}
            <View style={styles.navRow}>
                <TouchableOpacity style={styles.navBtn} onPress={prevMonth}>
                    <Text style={styles.navArrow}>◀</Text>
                </TouchableOpacity>
                <Text style={styles.monthLabel}>{MONTHS[viewMonth]} {viewYear}</Text>
                <TouchableOpacity style={styles.navBtn} onPress={nextMonth}>
                    <Text style={styles.navArrow}>▶</Text>
                </TouchableOpacity>
            </View>
            {/* Day headers */}
            <View style={styles.dayRow}>
                {DAYS.map(d => (
                    <Text key={d} style={styles.dayHeader}>{d}</Text>
                ))}
            </View>
            {/* Date cells */}
            <View style={styles.grid}>
                {cells.map((day, idx) => {
                    if (!day) return <View key={`e-${idx}`} style={styles.cell} />;
                    const cellDate = new Date(viewYear, viewMonth, day);
                    const dateStr = toDateStr(cellDate);
                    const isPast = cellDate < minD;
                    const isSelected = dateStr === selectedDate;
                    const isToday = dateStr === toDateStr(today);
                    return (
                        <TouchableOpacity
                            key={dateStr}
                            style={[
                                styles.cell,
                                isSelected && styles.cellSelected,
                                isToday && !isSelected && styles.cellToday,
                                isPast && styles.cellDisabled,
                            ]}
                            onPress={() => !isPast && onSelect(dateStr)}
                            disabled={isPast}
                            activeOpacity={isPast ? 1 : 0.7}
                        >
                            <Text style={[
                                styles.cellText,
                                isSelected && styles.cellTextSelected,
                                isToday && !isSelected && styles.cellTextToday,
                                isPast && styles.cellTextDisabled,
                            ]}>
                                {day}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
}
const styles = StyleSheet.create({
    container: {
        backgroundColor: Colors.card,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
        borderColor: Colors.border,
        padding: Spacing.md,
        marginTop: 8,
    },
    navRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    navBtn: {
        backgroundColor: Colors.surface,
        borderRadius: BorderRadius.sm,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    navArrow: { color: Colors.primary, fontWeight: '800', fontSize: 16 },
    monthLabel: {
        color: Colors.textPrimary,
        fontWeight: '700',
        fontSize: FontSize.md,
    },
    dayRow: {
        flexDirection: 'row',
        marginBottom: 6,
    },
    dayHeader: {
        flex: 1,
        textAlign: 'center',
        color: Colors.textMuted,
        fontSize: FontSize.xs,
        fontWeight: '600',
        textTransform: 'uppercase',
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
    },
    cell: {
        width: '14.28%',
        aspectRatio: 1,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: BorderRadius.round,
    },
    cellSelected: {
        backgroundColor: Colors.primary,
    },
    cellToday: {
        borderWidth: 1,
        borderColor: Colors.primary,
    },
    cellDisabled: {
        opacity: 0.3,
    },
    cellText: {
        color: Colors.textSecondary,
        fontSize: FontSize.sm,
        fontWeight: '500',
    },
    cellTextSelected: { color: '#0b0f1a', fontWeight: '800' },
    cellTextToday: { color: Colors.primary, fontWeight: '700' },
    cellTextDisabled: { color: Colors.textMuted },
});