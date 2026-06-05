import React from 'react';
import { View, Text, StyleSheet, Platform, TouchableOpacity } from 'react-native';
import BottomSheetModal from './BottomSheetModal';
import NeoBrutalPillButton from './NeoBrutalPillButton';

const C = {
  bg: '#FAFBF7',
  primary: '#03594D',
  primaryAlpha8: 'rgba(3,89,77,0.08)',
  primaryAlpha50: 'rgba(3,89,77,0.50)',
};

type Props = {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  closeA11y: string;
  onConfirm: () => void;
};

/**
 * Veni token bilgi popup’ı (`TokenPurchaseScreen` TokenUsagePopup) ile aynı sheet stili.
 */
export default function StoryGenerationErrorSheet({
  visible,
  title,
  body,
  confirmLabel,
  closeA11y,
  onConfirm,
}: Props) {
  return (
    <BottomSheetModal visible={visible} onClose={onConfirm} sheetStyle={styles.sheet}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <TouchableOpacity
          style={styles.closeBtn}
          onPress={onConfirm}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={closeA11y}
        >
          <Text style={styles.closeBtnText}>✕</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.body}>{body}</Text>
      <View style={styles.cta}>
        <NeoBrutalPillButton
          label={confirmLabel}
          onPress={onConfirm}
          fontSize={15}
          lineHeight={19}
          minHeight={52}
          paddingVertical={14}
          accessibilityLabel={confirmLabel}
        />
      </View>
      <View style={{ height: Platform.OS === 'ios' ? 24 : 16 }} />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: C.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(3,89,77,0.10)',
  },
  title: {
    flex: 1,
    paddingRight: 12,
    fontSize: 15,
    fontFamily: 'MontserratAlternates_500Medium',
    color: C.primary,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.primaryAlpha8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 13,
    fontFamily: 'MontserratAlternates_500Medium',
    color: C.primary,
    lineHeight: 16,
  },
  body: {
    fontSize: 13,
    fontFamily: 'MontserratAlternates_400Regular',
    color: C.primaryAlpha50,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 18,
    lineHeight: 20,
  },
  cta: {
    paddingHorizontal: 20,
    paddingBottom: 4,
  },
});
