import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, borderRadius, spacing } from '../../config/designSystem';
import NeoBrutalPillButton, { NEO_BRUTAL_GREEN } from './NeoBrutalPillButton';
import {
  applyVoiceCloneSelectionForStory,
  getStoredActiveVoiceCloneId,
  isCloneReadyForNarration,
  loadPickableVoiceClones,
  type VoiceClonePickable,
} from '../../voiceClone/voiceClonePickerStorage';

type Props = {
  visible: boolean;
  onDismiss: () => void;
  /** Seçilen klon `@kaka/active_voice_clone_id` olarak kaydedildikten ve referans URI eşlendikten sonra. */
  onPickConfirmed: () => void;
  onGoToVoiceClone: () => void;
};

const TEAL = colors.textPrimary;
const VENI_GOLD_ORANGE = '#FEC067';
const TRACK_MINT = '#83EEA6';

export default function VoiceClonePickerModal({
  visible,
  onDismiss,
  onPickConfirmed,
  onGoToVoiceClone,
}: Props) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const cardMax = Math.min(360, width - 40);

  const [loading, setLoading] = useState(true);
  const [clones, setClones] = useState<VoiceClonePickable[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await loadPickableVoiceClones();
      setClones(list);
      const active = await getStoredActiveVoiceCloneId();
      const firstReady = list.find((c) => isCloneReadyForNarration(c));
      if (active && list.some((c) => c.id === active && isCloneReadyForNarration(c))) {
        setSelectedId(active);
      } else if (firstReady) {
        setSelectedId(firstReady.id);
      } else if (list[0]) {
        setSelectedId(list[0].id);
      } else {
        setSelectedId(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) void load();
  }, [visible, load]);

  const selected = clones.find((c) => c.id === selectedId);
  const confirmEnabled = Boolean(selected && isCloneReadyForNarration(selected));
  const hasClonesButNoneReady =
    !loading &&
    clones.length > 0 &&
    !clones.some((c) => isCloneReadyForNarration(c));

  const onConfirmPress = async () => {
    if (!selected || !confirmEnabled) return;
    await applyVoiceCloneSelectionForStory(selected.id);
    onPickConfirmed();
    onDismiss();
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
          style={[styles.cardOuter, { maxWidth: cardMax, maxHeight: Math.min(height * 0.78, 520) }]}
          onPress={(e) => e.stopPropagation()}
          accessibilityViewIsModal
        >
          <View style={styles.cardFront}>
            <Text style={styles.title}>{t('storyForm.voiceClonePickerTitle')}</Text>
            <Text style={styles.sub}>{t('storyForm.voiceClonePickerSub')}</Text>

            {loading ? (
              <ActivityIndicator style={styles.loader} color={TEAL} />
            ) : clones.length === 0 ? (
              <View style={styles.emptyBlock}>
                <Text style={styles.emptyText}>{t('storyForm.voiceClonePickerEmpty')}</Text>
                <NeoBrutalPillButton
                  label={t('storyForm.voiceClonePickerGoRecord')}
                  onPress={() => {
                    onDismiss();
                    onGoToVoiceClone();
                  }}
                  style={styles.fullBleedBtn}
                  backgroundColor={colors.accent}
                  fontSize={13}
                  lineHeight={18}
                  minHeight={44}
                  paddingVertical={10}
                  textStyle={styles.pillLabelOnFace}
                  accessibilityLabel={t('storyForm.voiceClonePickerGoRecord')}
                />
              </View>
            ) : (
              <ScrollView
                style={styles.listScroll}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {clones.map((c) => {
                  const ready = isCloneReadyForNarration(c);
                  const isSel = c.id === selectedId;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setSelectedId(c.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: isSel }}
                      accessibilityLabel={`${c.title}${ready ? '' : `: ${t('storyForm.voiceClonePickerNotReady')}`}`}
                      disabled={false}
                      style={({ pressed }) => [
                        styles.row,
                        isSel && styles.rowSelected,
                        pressed && styles.rowPressed,
                      ]}
                    >
                      <View style={[styles.radioOuter, isSel && styles.radioOuterOn]}>
                        {isSel ? <View style={styles.radioInner} /> : null}
                      </View>
                      <View style={styles.rowTextWrap}>
                        <Text style={[styles.rowTitle, !ready && styles.rowTitleMuted]} numberOfLines={2}>
                          {c.title.trim() || '—'}
                        </Text>
                        {!ready ? (
                          <Text style={styles.rowHint}>{t('storyForm.voiceClonePickerNotReady')}</Text>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            {hasClonesButNoneReady ? (
              <NeoBrutalPillButton
                label={t('storyForm.voiceClonePickerGoRecord')}
                onPress={() => {
                  onDismiss();
                  onGoToVoiceClone();
                }}
                style={{ ...styles.fullBleedBtn, ...styles.goRecordAfterList }}
                backgroundColor={VENI_GOLD_ORANGE}
                fontSize={13}
                lineHeight={18}
                minHeight={44}
                paddingVertical={10}
                textStyle={styles.pillLabelOnFace}
                accessibilityLabel={t('storyForm.voiceClonePickerGoRecord')}
              />
            ) : null}

            <View style={styles.actions}>
              <NeoBrutalPillButton
                label={t('storyForm.voiceClonePickerCancel')}
                onPress={onDismiss}
                style={styles.actionPill}
                backgroundColor={VENI_GOLD_ORANGE}
                fontSize={13}
                lineHeight={18}
                minHeight={44}
                paddingVertical={10}
                textStyle={styles.pillLabelOnFace}
                accessibilityLabel={t('storyForm.voiceClonePickerCancel')}
              />
              <NeoBrutalPillButton
                label={t('storyForm.voiceClonePickerUseSelected')}
                onPress={() => void onConfirmPress()}
                style={styles.actionPill}
                backgroundColor={colors.accent}
                fontSize={13}
                lineHeight={18}
                minHeight={44}
                paddingVertical={10}
                textStyle={styles.pillLabelOnFace}
                disabled={!confirmEnabled || loading || clones.length === 0}
                accessibilityLabel={t('storyForm.voiceClonePickerUseSelected')}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(3,89,77,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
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
    marginBottom: spacing.xs,
    letterSpacing: -0.2,
  },
  sub: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.md,
  },
  loader: {
    marginVertical: spacing.xl,
  },
  emptyBlock: {
    gap: spacing.md,
    marginVertical: spacing.sm,
  },
  emptyText: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  fullBleedBtn: {
    marginTop: spacing.xs,
    alignSelf: 'stretch',
  },
  goRecordAfterList: {
    marginBottom: spacing.sm,
  },
  listScroll: {
    maxHeight: 220,
    marginBottom: spacing.sm,
  },
  listContent: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: 'rgba(3,89,77,0.22)',
    backgroundColor: colors.gray50,
  },
  rowSelected: {
    borderColor: TEAL,
    backgroundColor: TRACK_MINT,
  },
  rowPressed: {
    opacity: 0.9,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: TEAL,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  radioOuterOn: {
    borderColor: TEAL,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: TEAL,
  },
  rowTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontFamily: 'MontserratAlternates_600SemiBold',
    fontSize: 15,
    color: TEAL,
  },
  rowTitleMuted: {
    opacity: 0.65,
  },
  rowHint: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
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
