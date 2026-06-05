import React from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, borderRadius, spacing } from '../../config/designSystem';
import NeoBrutalPillButton, { NEO_BRUTAL_GREEN } from './NeoBrutalPillButton';

type Props = {
  visible: boolean;
  /** Omit for message-only dialogs (e.g. story delete confirmation). */
  title?: string;
  message: string;
  cancelLabel?: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  cancelAccessibilityLabel?: string;
  confirmAccessibilityLabel?: string;
};

/**
 * Two-button neo-brutalist confirm — same card / pill row as `StoryGenerationConfirmModal` (Veni).
 */
export default function NeoBrutalConfirmModal({
  visible,
  title,
  message,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
  cancelAccessibilityLabel,
  confirmAccessibilityLabel,
}: Props) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const cardMax = Math.min(340, width - 48);
  const backLabel = cancelLabel ?? t('common.cancel');
  const titleTrim = title?.trim() ?? '';
  const a11y = titleTrim ? `${titleTrim}. ${message}` : message;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <Pressable style={styles.overlay} onPress={onCancel} accessibilityRole="button">
        <Pressable
          style={[styles.cardOuter, { maxWidth: cardMax }]}
          onPress={(e) => e.stopPropagation()}
          accessibilityViewIsModal
        >
          <View style={styles.cardFront}>
            {titleTrim !== '' ? (
              <Text style={styles.title} accessibilityRole="header">
                {titleTrim}
              </Text>
            ) : null}
            <Text style={styles.body} accessibilityRole="text" accessibilityLabel={a11y}>
              {message}
            </Text>
            <View style={styles.actions}>
              <NeoBrutalPillButton
                label={backLabel}
                onPress={onCancel}
                style={styles.actionPill}
                backgroundColor={VENI_GOLD_ORANGE}
                fontSize={13}
                lineHeight={18}
                minHeight={44}
                paddingVertical={10}
                textStyle={styles.pillLabelOnFace}
                accessibilityLabel={cancelAccessibilityLabel ?? backLabel}
              />
              <NeoBrutalPillButton
                label={confirmLabel}
                onPress={onConfirm}
                style={styles.actionPill}
                backgroundColor={colors.accent}
                fontSize={13}
                lineHeight={18}
                minHeight={44}
                paddingVertical={10}
                textStyle={styles.pillLabelOnFace}
                accessibilityLabel={confirmAccessibilityLabel ?? confirmLabel}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const TEAL = colors.textPrimary;
const VENI_GOLD_ORANGE = '#FEC067';

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(3,89,77,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  cardOuter: {
    width: '100%',
    alignSelf: 'center',
  },
  cardFront: {
    backgroundColor: colors.gray50,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: TEAL,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  title: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 17,
    color: TEAL,
    textAlign: 'center',
    marginBottom: spacing.sm,
    letterSpacing: -0.2,
  },
  body: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
    alignItems: 'stretch',
  },
  actionPill: {
    flex: 1,
  },
  pillLabelOnFace: {
    fontFamily: 'MontserratAlternates_400Regular',
    color: NEO_BRUTAL_GREEN,
  },
});
