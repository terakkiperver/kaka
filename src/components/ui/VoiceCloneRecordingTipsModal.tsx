import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  Linking,
  ScrollView,
} from 'react-native';
import { Trans, useTranslation } from 'react-i18next';
import { colors, borderRadius, spacing } from '../../config/designSystem';
import { environment } from '../../config/environment';
import NeoBrutalPillButton, { NEO_BRUTAL_GREEN } from './NeoBrutalPillButton';

type Props = {
  visible: boolean;
  onDismiss: () => void;
  onStartRecording: () => void;
};

/**
 * Ses klonlama kaydı öncesi kısa ipuçları + açık rıza — `StoryGenerationConfirmModal` kart stiliyle aynı.
 */
export default function VoiceCloneRecordingTipsModal({
  visible,
  onDismiss,
  onStartRecording,
}: Props) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const cardMax = Math.min(340, width - 48);
  const cardMaxHeight = Math.round(height * 0.82);
  const [consentChecked, setConsentChecked] = useState(false);

  useEffect(() => {
    if (!visible) setConsentChecked(false);
  }, [visible]);

  const openTerms = useCallback(() => {
    Linking.openURL(environment.legal.termsUrl).catch(() => {});
  }, []);

  const openPrivacy = useCallback(() => {
    Linking.openURL(environment.legal.privacyUrl).catch(() => {});
  }, []);

  const tips = [
    t('voiceClone.recordingTipsQuiet'),
    t('voiceClone.recordingTipsMic'),
    t('voiceClone.recordingTipsExpressive'),
  ];

  const a11y = `${t('voiceClone.recordingTipsTitle')} ${tips.join('. ')}`;

  const handleStart = () => {
    if (!consentChecked) return;
    onDismiss();
    onStartRecording();
  };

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
          style={[styles.cardOuter, { maxWidth: cardMax, maxHeight: cardMaxHeight }]}
          onPress={(e) => e.stopPropagation()}
          accessibilityViewIsModal
        >
          <ScrollView
            style={styles.cardScroll}
            contentContainerStyle={styles.cardScrollContent}
            showsVerticalScrollIndicator
            bounces={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.cardFront}>
              <Text style={styles.title} accessibilityRole="header">
                {t('voiceClone.recordingTipsTitle')}
              </Text>
              <View style={styles.bullets} accessibilityRole="text" accessibilityLabel={a11y}>
                {tips.map((line) => (
                  <Text key={line} style={styles.bullet}>
                    {'\u2022 '}
                    {line}
                  </Text>
                ))}
              </View>
              <Pressable
                style={styles.consentRow}
                onPress={() => setConsentChecked((v) => !v)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: consentChecked }}
                accessibilityLabel={t('voiceClone.recordingConsentLabel')}
              >
                <View style={[styles.cb, consentChecked && styles.cbOn]}>
                  {consentChecked ? <Text style={styles.cbMark}>✓</Text> : null}
                </View>
                <Trans
                  parent={Text}
                  style={styles.consentTxt}
                  i18nKey="voiceClone.recordingConsentLabel"
                  components={{
                    terms: <Text style={styles.consentLink} onPress={openTerms} />,
                    privacy: <Text style={styles.consentLink} onPress={openPrivacy} />,
                  }}
                />
              </Pressable>
              <View style={styles.actions}>
                <NeoBrutalPillButton
                  label={t('voiceClone.recordingTipsBack')}
                  onPress={onDismiss}
                  style={styles.actionPill}
                  backgroundColor={VENI_GOLD_ORANGE}
                  fontSize={13}
                  lineHeight={18}
                  minHeight={44}
                  paddingVertical={10}
                  textStyle={styles.pillLabelOnFace}
                  accessibilityLabel={t('voiceClone.recordingTipsBack')}
                />
                <NeoBrutalPillButton
                  label={t('voiceClone.recordingTipsStart')}
                  onPress={handleStart}
                  disabled={!consentChecked}
                  style={styles.actionPill}
                  backgroundColor={colors.accent}
                  fontSize={13}
                  lineHeight={18}
                  minHeight={44}
                  paddingVertical={10}
                  textStyle={styles.pillLabelOnFace}
                  accessibilityLabel={
                    consentChecked
                      ? t('voiceClone.recordingTipsStart')
                      : t('voiceClone.recordingConsentRequired')
                  }
                />
              </View>
            </View>
          </ScrollView>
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
  cardScroll: {
    flexGrow: 0,
  },
  cardScrollContent: {
    flexGrow: 0,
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
    marginBottom: spacing.md,
    letterSpacing: -0.2,
  },
  bullets: {
    gap: spacing.sm,
  },
  bullet: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'left',
    lineHeight: 24,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: spacing.md,
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: `${TEAL}22`,
  },
  cb: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: TEAL,
    marginTop: 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cbOn: {
    backgroundColor: TEAL,
  },
  cbMark: {
    color: colors.textInverse,
    fontSize: 14,
    fontWeight: '700',
  },
  consentTxt: {
    flex: 1,
    flexShrink: 1,
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  consentLink: {
    textDecorationLine: 'underline',
    color: TEAL,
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
