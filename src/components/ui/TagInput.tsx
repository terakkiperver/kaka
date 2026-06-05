import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, typography } from '../../config/designSystem';
import { textInputStoryContentProps } from '../../utils/textInputLocaleProps';

interface Props {
  label?: string;
  placeholder?: string;
  tags: string[];
  onChange: (tags: string[]) => void;
}

export default function TagInput({ label, placeholder, tags, onChange }: Props) {
  const [inputVal, setInputVal] = useState('');

  const addTag = (text: string) => {
    const trimmed = text.trim().replace(/,$/, '').trim();
    if (trimmed && !tags.includes(trimmed)) {
      onChange([...tags, trimmed]);
    }
    setInputVal('');
  };

  const removeTag = (tag: string) => {
    onChange(tags.filter((t) => t !== tag));
  };

  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.inputBox}>
        {tags.map((tag) => (
          <View key={tag} style={styles.tag}>
            <Text style={styles.tagText}>{tag}</Text>
            <TouchableOpacity onPress={() => removeTag(tag)}>
              <Text style={styles.tagRemove}>×</Text>
            </TouchableOpacity>
          </View>
        ))}
        <TextInput
          value={inputVal}
          onChangeText={(text) => {
            if (text.endsWith(',')) {
              addTag(text);
            } else {
              setInputVal(text);
            }
          }}
          onSubmitEditing={() => addTag(inputVal)}
          placeholder={tags.length === 0 ? (placeholder ?? 'Yazın ve Enter\'a basın...') : ''}
          placeholderTextColor={colors.textTertiary}
          style={styles.textInput}
          returnKeyType="done"
          blurOnSubmit={false}
          {...textInputStoryContentProps()}
        />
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
    marginBottom: spacing.xs,
  },
  inputBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: borderRadius.xl,
    padding: spacing.sm,
    backgroundColor: '#FFFFFF',
    minHeight: 50,
    alignItems: 'center',
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: borderRadius.full,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
    gap: 4,
  },
  tagText: {
    color: colors.bgPink,
    fontSize: typography.fontSize.sm,
  },
  tagRemove: {
    color: colors.bgPink,
    fontSize: 16,
    fontWeight: 'bold',
    lineHeight: 18,
  },
  textInput: {
    flex: 1,
    minWidth: 100,
    fontSize: typography.fontSize.base,
    color: colors.textPrimary,
    paddingVertical: 2,
  },
});
