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
import NeoBrutalPillButton from './NeoBrutalPillButton';

type Props = {
  visible: boolean;
  onCancel: () => void;
  onGoToVoiceClone: () => void;
};

/**
 * Referans ses yokken masal üretiminden önce — StoryGenerationConfirmModal ile aynı kart dili.
 */
export default function VoiceClonePromptModal({
  visible,
  onCancel,
  onGoToVoiceClone,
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
      onRequestClose={onCancel}
    >
      <Pressable
        style={[styles.overlay, { paddingHorizontal: spacing.lg }]}
        onPress={onCancel}
        accessibilityRole="button"
      >
        <Pressable
          style={[styles.cardOuter, { maxWidth: cardMax }]}
          onPress={(e) => e.stopPropagation()}
          accessibilityViewIsModal
        >
          <View style={styles.cardFront}>
            <Text style={styles.title} accessibilityRole="header">
              {t('storyForm.voiceClonePromptTitle')}
            </Text>
            <Text style={styles.body}>{t('storyForm.voiceClonePromptBody')}</Text>
            <View style={styles.actions}>
              <NeoBrutalPillButton
                label={t('storyForm.voiceClonePromptStay')}
                onPress={onCancel}
                style={styles.actionPill}
                backgroundColor="#FEC067"
                fontSize={13}
                lineHeight={18}
                minHeight={44}
                paddingVertical={10}
                textStyle={styles.pillLabelOnFace}
                accessibilityLabel={t('storyForm.voiceClonePromptStay')}
              />
              <NeoBrutalPillButton
                label={t('storyForm.voiceClonePromptGo')}
                onPress={onGoToVoiceClone}
                style={styles.actionPill}
                backgroundColor={colors.accent}
                fontSize={13}
                lineHeight={18}
                minHeight={44}
                paddingVertical={10}
                textStyle={styles.pillLabelOnFace}
                accessibilityLabel={t('storyForm.voiceClonePromptGo')}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const TEAL = colors.textPrimary;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(3,89,77,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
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
    fontSize: 16,
    color: TEAL,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  body: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 14,
    lineHeight: 20,
    color: TEAL,
    textAlign: 'center',
    marginBottom: spacing.md,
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
    color: '#03594D',
  },
});
