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
  onDismiss: () => void;
  onOpenPreviousClones: () => void;
};

/** Aynı layout / stiller ile `StoryGenerationConfirmModal` — slot dolu uyarısı. */
export default function VoiceCloneSlotFullModal({
  visible,
  onDismiss,
  onOpenPreviousClones,
}: Props) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const cardMax = Math.min(340, width - 48);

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
              {t('voiceClone.slotFullTitle')}
            </Text>
            <Text style={styles.body}>{t('voiceClone.slotFullBody')}</Text>
            <View style={styles.actions}>
              <NeoBrutalPillButton
                label={t('voiceClone.slotFullDismiss')}
                onPress={onDismiss}
                style={styles.actionPill}
                backgroundColor={VENI_GOLD_ORANGE}
                fontSize={13}
                lineHeight={18}
                minHeight={44}
                paddingVertical={10}
                textStyle={styles.pillLabelOnFace}
                accessibilityLabel={t('voiceClone.slotFullDismiss')}
              />
              <NeoBrutalPillButton
                label={t('voiceClone.slotFullOpenHistory')}
                onPress={onOpenPreviousClones}
                style={styles.actionPill}
                backgroundColor={colors.accent}
                fontSize={13}
                lineHeight={18}
                minHeight={44}
                paddingVertical={10}
                textStyle={styles.pillLabelOnFace}
                accessibilityLabel={t('voiceClone.slotFullOpenHistory')}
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
    lineHeight: 24,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.sm,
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
