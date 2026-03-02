import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, typography } from '../../config/designSystem';

interface Option {
  value: string;
  label: string;
}

interface Props {
  label?: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
}

export default function RadioGroup({ label, options, value, onChange }: Props) {
  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.row}>
        {options.map((opt) => (
          <TouchableOpacity
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[
              styles.option,
              value === opt.value ? styles.optionSelected : styles.optionDefault,
            ]}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.optionText,
                value === opt.value ? styles.optionTextSelected : null,
              ]}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.md },
  label: {
    fontSize: typography.fontSize.sm,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    flex: 1,
    minWidth: 70,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.xl,
    borderWidth: 2,
    alignItems: 'center',
  },
  optionDefault: {
    borderColor: colors.border,
    backgroundColor: '#FFFFFF',
  },
  optionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.accent,
  },
  optionText: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    fontWeight: '500',
    textAlign: 'center',
  },
  optionTextSelected: {
    color: colors.primary,
    fontWeight: '700',
  },
});
