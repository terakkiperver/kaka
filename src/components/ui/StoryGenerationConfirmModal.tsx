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
import VeniToken from './VeniToken';
import NeoBrutalPillButton, { NEO_BRUTAL_GREEN } from './NeoBrutalPillButton';

type Props = {
  visible: boolean;
  veniAmount: number;
  onCancel: () => void;
  onContinue: () => void;
};

/**
 * Masal üretiminden önce Veni maliyeti onayı — neo-brutalist kart, design system renkleri.
 */
export default function StoryGenerationConfirmModal({
  visible,
  veniAmount,
  onCancel,
  onContinue,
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
      <Pressable style={styles.overlay} onPress={onCancel} accessibilityRole="button">
        <Pressable
          style={[styles.cardOuter, { maxWidth: cardMax }]}
          onPress={(e) => e.stopPropagation()}
          accessibilityViewIsModal
        >
          <View style={styles.cardFront}>
            <View
              style={styles.messageRow}
              accessibilityRole="text"
              accessibilityLabel={`${t('storyForm.confirmVeniMessagePrefix')}${veniAmount} Veni${t('storyForm.confirmVeniMessageSuffix')}`}
            >
              <Text style={styles.body}>{t('storyForm.confirmVeniMessagePrefix')}</Text>
              <Text style={styles.amount}>{String(Math.max(0, Math.floor(veniAmount)))}</Text>
              <VeniToken width={26} height={31} />
              <Text style={styles.body}>{t('storyForm.confirmVeniMessageSuffix')}</Text>
            </View>
            <View style={styles.actions}>
              <NeoBrutalPillButton
                label={t('storyForm.confirmVeniBack')}
                onPress={onCancel}
                style={styles.actionPill}
                backgroundColor={VENI_GOLD_ORANGE}
                fontSize={13}
                lineHeight={18}
                minHeight={44}
                paddingVertical={10}
                textStyle={styles.pillLabelOnFace}
                accessibilityLabel={t('storyForm.confirmVeniBack')}
              />
              <NeoBrutalPillButton
                label={t('storyForm.confirmVeniContinue')}
                onPress={onContinue}
                style={styles.actionPill}
                backgroundColor={colors.accent}
                fontSize={13}
                lineHeight={18}
                minHeight={44}
                paddingVertical={10}
                textStyle={styles.pillLabelOnFace}
                accessibilityLabel={t('storyForm.confirmVeniContinue')}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const TEAL = colors.textPrimary;
/** Veni rakam / token vurgusu ile aynı turuncu-altın */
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
  messageRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    rowGap: 4,
    columnGap: 4,
  },
  body: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  amount: {
    fontFamily: 'MontserratAlternates_800ExtraBold',
    fontSize: 20,
    color: VENI_GOLD_ORANGE,
    lineHeight: 26,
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
  /** Açık yüzeyler (turuncu / açık yeşil) üzerinde okunaklı koyu yeşil yazı */
  pillLabelOnFace: {
    fontFamily: 'MontserratAlternates_400Regular',
    color: NEO_BRUTAL_GREEN,
  },
});
