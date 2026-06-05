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
  title: string;
  message: string;
  /** Varsayılan: `common.done` */
  confirmLabel?: string;
  onDismiss: () => void;
};

/**
 * Kısa mesaj kutusu — `StoryGenerationConfirmModal` / Veni onayıyla aynı kart ve hap düğüm dili.
 */
export default function NeoBrutalMessageModal({
  visible,
  title,
  message,
  confirmLabel,
  onDismiss,
}: Props) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const cardMax = Math.min(340, width - 48);
  const label = confirmLabel ?? t('common.done');

  const a11y = `${title}. ${message}`;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <Pressable style={styles.overlay} onPress={onDismiss} accessibilityRole="button">
        <Pressable
          style={[styles.cardOuter, { maxWidth: cardMax }]}
          onPress={(e) => e.stopPropagation()}
          accessibilityViewIsModal
        >
          <View style={styles.cardFront}>
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            <Text style={styles.body} accessibilityRole="text" accessibilityLabel={a11y}>
              {message}
            </Text>
            <View style={styles.actions}>
              <NeoBrutalPillButton
                label={label}
                onPress={onDismiss}
                style={styles.actionPillFull}
                backgroundColor={VENI_GOLD_ORANGE}
                fontSize={13}
                lineHeight={18}
                minHeight={44}
                paddingVertical={10}
                textStyle={styles.pillLabelOnFace}
                accessibilityLabel={label}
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
    marginTop: spacing.lg,
    alignSelf: 'stretch',
  },
  actionPillFull: {
    width: '100%',
    alignSelf: 'stretch',
  },
  pillLabelOnFace: {
    fontFamily: 'MontserratAlternates_400Regular',
    color: NEO_BRUTAL_GREEN,
  },
});
