import React, { useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
  Easing,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import NeoBrutalPillButton, { NEO_BRUTAL_GREEN } from '../../../components/ui/NeoBrutalPillButton';
import VeniMascotIcon from '../../../components/ui/VeniMascotIcon';
import SettingsLangPillButton, { FlagDE, FlagEN, FlagES, FlagTR } from '../../../components/ui/SettingsLangPillButton';
import { voiceCloneTheme as T } from './voiceCloneTheme';
import { CheckIcon, MicIconCircle, PlayIconSolid, StopIconSolid } from './icons';
import type { SampleLanguage } from './types';
import { VOICE_CLONE_MAX_RECORDING_SECONDS } from './recordingLimits';

function formatTime(totalSec: number) {
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

export function IntroStep({
  onStart,
  language,
  onLanguageChange,
  costFootnote,
}: {
  onStart: () => void;
  language: SampleLanguage;
  onLanguageChange: (l: SampleLanguage) => void;
  /** Shown below the start button (pricing / slot limits). */
  costFootnote?: string;
}) {
  const { t } = useTranslation();
  const steps = [
    { num: '1', title: t('voiceClone.howStep1Title'), desc: t('voiceClone.howStep1Desc'), color: '#FCCDDC' },
    { num: '2', title: t('voiceClone.howStep2Title'), desc: t('voiceClone.howStep2Desc'), color: '#FFFF95' },
    { num: '3', title: t('voiceClone.howStep3Title'), desc: t('voiceClone.howStep3Desc'), color: '#83EEA6' },
  ];
  return (
    <View style={ws.introLayout}>
      <ScrollView
        style={ws.introScrollFlex}
        contentContainerStyle={[ws.scrollPad, ws.introScrollPad, ws.introScrollContentOnly]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={ws.sectionHeading}>{t('voiceClone.howItWorksTitle')}</Text>
        <View style={ws.howStepsWrap}>
          {steps.map((item, i) => (
            <View key={item.num} style={ws.howRow}>
              <View style={[ws.howNum, { backgroundColor: item.color }]}>
                <Text style={ws.howNumText}>{item.num}</Text>
              </View>
              <View style={ws.howTextCol}>
                <Text style={ws.howTitle}>{item.title}</Text>
                <Text style={ws.howDesc}>{item.desc}</Text>
              </View>
            </View>
          ))}
        </View>
        <Text style={[ws.sectionHeading, ws.sampleLangHeading]}>
          {t('voiceClone.sampleLanguageLabel')}
        </Text>
        <View style={ws.tipsLangRow}>
          <SettingsLangPillButton
            compact
            label={t('account.langLabelEn')}
            FlagComp={FlagEN}
            selected={language === 'en'}
            onPress={() => onLanguageChange('en')}
          />
          <SettingsLangPillButton
            compact
            label={t('account.langLabelEs')}
            FlagComp={FlagES}
            selected={language === 'es'}
            onPress={() => onLanguageChange('es')}
          />
          <SettingsLangPillButton
            compact
            label={t('account.langLabelDe')}
            FlagComp={FlagDE}
            selected={language === 'de'}
            onPress={() => onLanguageChange('de')}
          />
          <SettingsLangPillButton
            compact
            label={t('account.langLabelTr')}
            FlagComp={FlagTR}
            selected={language === 'tr'}
            onPress={() => onLanguageChange('tr')}
          />
        </View>
      </ScrollView>
      <View style={ws.introFooter}>
        <NeoBrutalPillButton
          label={t('voiceClone.startVoiceClone')}
          onPress={onStart}
          backgroundColor="#83EEA6"
          leftSlot={<MicIconCircle size={20} color={NEO_BRUTAL_GREEN} />}
          fontSize={14}
          lineHeight={18}
          minHeight={48}
          paddingVertical={12}
          numberOfLines={2}
          textStyle={{ fontFamily: 'MontserratAlternates_800ExtraBold' }}
        />
        {costFootnote ? <Text style={ws.cloneCostFootnote}>{costFootnote}</Text> : null}
        <Text style={[ws.privacyNote, ws.introPrivacyNote]}>{t('voiceClone.privacyNote')}</Text>
      </View>
    </View>
  );
}

function WaveformStatic({ isActive }: { isActive: boolean }) {
  const heights = useMemo(() => Array.from({ length: 40 }, () => Math.random() * 28 + 6), [isActive]);
  return (
    <View style={ws.waveRow}>
      {heights.map((h, i) => (
        <View key={i} style={[ws.waveBar, { height: isActive ? h : 4, backgroundColor: isActive ? T.primary : T.textLight }]} />
      ))}
    </View>
  );
}

export function RecordingStep({
  isRecording,
  liveSeconds,
  sampleText,
  onStartRecording,
  onStop,
  maxRecordingSeconds = VOICE_CLONE_MAX_RECORDING_SECONDS,
}: {
  isRecording: boolean;
  liveSeconds: number;
  sampleText: string;
  onStartRecording: () => void;
  onStop: () => void;
  /** Üst süre sınırı (sn) — ilerleme çubuğu buna göre. */
  maxRecordingSeconds?: number;
}) {
  const { t } = useTranslation();
  const { height: windowHeight } = useWindowDimensions();
  const pulse = useRef(new Animated.Value(1)).current;
  const fadeRecord = useRef(new Animated.Value(isRecording ? 0 : 1)).current;
  const fadeStop = useRef(new Animated.Value(isRecording ? 1 : 0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeRecord, {
        toValue: isRecording ? 0 : 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(fadeStop, {
        toValue: isRecording ? 1 : 0,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [isRecording, fadeRecord, fadeStop]);

  useEffect(() => {
    if (!isRecording) {
      pulse.setValue(1);
      return;
    }
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.06, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 750, useNativeDriver: true }),
      ])
    );
    a.start();
    return () => a.stop();
  }, [pulse, isRecording]);

  let qualityLabel: string;
  let qualityColor: string;
  if (!isRecording) {
    qualityLabel = t('voiceClone.recordingArmedHint');
    qualityColor = T.textLight;
  } else if (liveSeconds < 15) {
    qualityLabel = t('voiceClone.qualityTooShort');
    qualityColor = T.red;
  } else if (liveSeconds < 30) {
    qualityLabel = t('voiceClone.qualityMinimum');
    qualityColor = T.accent3;
  } else if (liveSeconds < 45) {
    qualityLabel = t('voiceClone.qualityGoodLabel');
    qualityColor = T.accent2;
  } else if (liveSeconds < 60) {
    qualityLabel = t('voiceClone.qualityGreat');
    qualityColor = T.primaryLight;
  } else {
    qualityLabel = t('voiceClone.qualityExcellent');
    qualityColor = T.primaryLight;
  }

  const cap = Math.max(1, maxRecordingSeconds);
  const barPct = isRecording ? Math.min((liveSeconds / cap) * 100, 100) : 0;
  const needMore = Math.max(0, 15 - liveSeconds);

  const scriptScrollMaxH = Math.min(windowHeight * 0.38, 300);

  return (
    <View style={ws.recordingRoot}>
      <ScrollView
        style={ws.recordingScroll}
        contentContainerStyle={ws.recordingScrollContent}
        showsVerticalScrollIndicator
        keyboardShouldPersistTaps="handled"
      >
        <View style={ws.timerBlock}>
          <Text style={ws.timerBig}>{formatTime(liveSeconds)}</Text>
          <Text style={ws.timerCapHint}>
            {t('voiceClone.recordingMaxLimit', { seconds: cap })}
          </Text>
          <View style={ws.qualityRow}>
            <View style={[ws.qualityDot, { backgroundColor: qualityColor }]} />
            <Text style={[ws.qualityText, { color: qualityColor }]}>{qualityLabel}</Text>
          </View>
        </View>
        <View style={ws.qualityTrack}>
          <View style={[ws.qualityFill, { width: `${barPct}%` }]} />
        </View>
        <WaveformStatic isActive={isRecording} />
        <View style={ws.scriptCardOuter}>
          <Text style={ws.scriptCardHeading}>{t('voiceClone.calibrationTitle')}</Text>
          <ScrollView
            style={{ maxHeight: scriptScrollMaxH }}
            contentContainerStyle={ws.scriptCardScrollPad}
            showsVerticalScrollIndicator
            nestedScrollEnabled={Platform.OS === 'android'}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={ws.scriptCalibBody}>{sampleText}</Text>
          </ScrollView>
        </View>
      </ScrollView>

      <View style={ws.recordDock}>
        <View style={ws.recordCircleCol}>
          <View style={ws.recButtonSlot}>
            <Animated.View
              style={[ws.recBtnLayer, { opacity: fadeRecord }]}
              pointerEvents={isRecording ? 'none' : 'box-none'}
            >
              <TouchableOpacity style={ws.recPrimaryOuter} onPress={onStartRecording} activeOpacity={0.9}>
                <View style={ws.recPrimaryInner}>
                  <MicIconCircle size={32} color={T.white} />
                </View>
              </TouchableOpacity>
            </Animated.View>
            <Animated.View
              style={[ws.recBtnLayer, { opacity: fadeStop }]}
              pointerEvents={isRecording ? 'box-none' : 'none'}
            >
              <Animated.View style={{ transform: [{ scale: pulse }] }}>
                <TouchableOpacity style={ws.recPrimaryOuter} onPress={onStop} activeOpacity={0.9}>
                  <View style={ws.recPrimaryInner}>
                    <StopIconSolid size={32} color={T.white} />
                  </View>
                </TouchableOpacity>
              </Animated.View>
            </Animated.View>
          </View>
          <Text style={ws.tapHint}>
            {isRecording
              ? liveSeconds < 15
                ? t('voiceClone.recordMoreSeconds', { seconds: needMore })
                : t('voiceClone.tapToStop')
              : t('voiceClone.tapToStartRecording')}
          </Text>
        </View>
      </View>
    </View>
  );
}

const PROCESSING_VENI_W = 76;
const PROCESSING_VENI_H = Math.round((PROCESSING_VENI_W * 170) / 200);

export function ProcessingStep() {
  const { t } = useTranslation();
  return (
    <View style={ws.processingWrap}>
      <View style={ws.processingInner}>
        <View style={ws.processingMascot}>
          <VeniMascotIcon width={PROCESSING_VENI_W} height={PROCESSING_VENI_H} autoBlink />
        </View>
        <Text style={ws.processingTitle}>{t('voiceClone.processingTitle')}</Text>
        <Text style={ws.processingSub}>{t('voiceClone.processingSubtitle')}</Text>
      </View>
    </View>
  );
}

export function PreviewStep({
  onPlay,
  onSave,
  loadingPlay,
  previewSampleText,
}: {
  onPlay: () => void;
  onSave: () => void;
  loadingPlay: boolean;
  /** Short Fish TTS line (not the calibration recording script). */
  previewSampleText: string;
}) {
  const { t } = useTranslation();
  const previewBars = useMemo(() => Array.from({ length: 24 }, () => 6 + Math.random() * 18), []);
  return (
    <ScrollView contentContainerStyle={ws.scrollPad} showsVerticalScrollIndicator={false}>
      <View style={ws.previewHeader}>
        <View style={ws.checkCircle}>
          <CheckIcon size={32} />
        </View>
        <Text style={ws.previewTitle}>{t('voiceClone.previewTitle')}</Text>
        <Text style={ws.previewSub}>{t('voiceClone.previewSubtitle')}</Text>
      </View>
      <View style={ws.card}>
        <Text style={ws.previewCardLabel}>{t('voiceClone.previewCardLabel')}</Text>
        <Text style={ws.previewSampleCaption}>{t('voiceClone.previewSampleCaption')}</Text>
        <Text style={ws.previewSampleBody}>{previewSampleText}</Text>
        <View style={ws.previewPlayerRow}>
          <TouchableOpacity style={ws.previewPlayBtn} onPress={onPlay} disabled={loadingPlay}>
            {loadingPlay ? (
              <ActivityIndicator color={T.white} />
            ) : (
              <PlayIconSolid size={18} />
            )}
          </TouchableOpacity>
          <View style={ws.previewFakeWave}>
            {previewBars.map((h, i) => (
              <View
                key={i}
                style={[
                  ws.previewBar,
                  { height: h, backgroundColor: i < 10 ? T.primary : `${T.textLight}66` },
                ]}
              />
            ))}
          </View>
        </View>
      </View>
      <View style={ws.previewSaveWrap}>
        <NeoBrutalPillButton
          label={t('voiceClone.saveMyVoice')}
          onPress={onSave}
          backgroundColor="#83EEA6"
          leftSlot={<CheckIcon size={20} color={NEO_BRUTAL_GREEN} />}
          fontSize={14}
          lineHeight={18}
          minHeight={48}
          paddingVertical={12}
          numberOfLines={2}
          textStyle={{ fontFamily: 'MontserratAlternates_800ExtraBold' }}
        />
      </View>
    </ScrollView>
  );
}

export function DoneStep({ onCreateStory }: { onCreateStory: () => void }) {
  const { t } = useTranslation();
  return (
    <ScrollView contentContainerStyle={ws.scrollPad} showsVerticalScrollIndicator={false}>
      <View style={ws.doneInner}>
        <Text style={ws.doneTitle}>{t('voiceClone.doneTitle')}</Text>
        <Text style={ws.doneSub}>{t('voiceClone.doneSubtitle')}</Text>
        <View style={ws.doneCreateWrap}>
          <NeoBrutalPillButton
            label={t('voiceClone.createStory')}
            onPress={onCreateStory}
            backgroundColor="#83EEA6"
            width={188}
            fontSize={14}
            lineHeight={18}
            minHeight={48}
            paddingVertical={12}
            numberOfLines={2}
            textStyle={{ fontFamily: 'MontserratAlternates_800ExtraBold' }}
          />
        </View>
      </View>
    </ScrollView>
  );
}

const ws = StyleSheet.create({
  recordingRoot: {
    flex: 1,
  },
  recordingScroll: {
    flex: 1,
  },
  recordingScrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    flexGrow: 1,
  },
  recordDock: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 22 : 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: T.borderSoft,
    backgroundColor: T.bg,
  },
  scriptCardOuter: {
    backgroundColor: T.cardBg,
    borderRadius: 16,
    padding: 16,
    paddingTop: 14,
    marginBottom: 12,
  },
  scriptCardHeading: {
    fontFamily: 'MontserratAlternates_800ExtraBold',
    fontSize: 15,
    color: T.primary,
    marginBottom: 10,
    textAlign: 'center',
  },
  scriptCardScrollPad: { paddingBottom: 4 },
  scriptCalibBody: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 15,
    lineHeight: 24,
    color: T.text,
  },
  scrollPad: { paddingHorizontal: 24, paddingBottom: 40 },
  introLayout: { flex: 1 },
  introScrollFlex: { flex: 1 },
  /** Üstte VoiceCloneScreen intro başlık + divider; küçük boşluk yeterli */
  introScrollPad: { paddingTop: 12 },
  introScrollContentOnly: { paddingBottom: 12 },
  introFooter: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 4,
    marginBottom: 4,
  },
  introPrivacyNote: {
    marginTop: 8,
  },
  cloneCostFootnote: {
    marginTop: 10,
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 12,
    lineHeight: 17,
    color: T.primary,
    textAlign: 'center',
    paddingHorizontal: 8,
    opacity: 0.92,
  },
  sectionHeading: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 16,
    color: T.primary,
    marginBottom: 20,
  },
  sampleLangHeading: {
    marginTop: 12,
  },
  howStepsWrap: {
    marginBottom: 28,
  },
  howRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  howNum: {
    width: 36,
    height: 36,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  howNumText: { fontFamily: 'MontserratAlternates_700Bold', fontSize: 16, color: T.primary },
  howTextCol: { flex: 1 },
  howTitle: { fontFamily: 'MontserratAlternates_600SemiBold', fontSize: 14, color: '#03594D' },
  howDesc: { fontFamily: 'MontserratAlternates_300Light', fontSize: 12, color: '#03594D' },
  privacyNote: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 11,
    color: T.textLight,
    textAlign: 'center',
    marginTop: 12,
  },
  card: {
    backgroundColor: T.cardBg,
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  tipsLangRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    alignItems: 'center',
    gap: 14,
    marginTop: 2,
    marginBottom: 20,
  },
  scriptCard: {
    backgroundColor: T.cardBg,
    borderRadius: 20,
    padding: 24,
    maxHeight: 280,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  scriptPara: {
    fontFamily: 'MontserratAlternates_600SemiBold',
    fontSize: 16,
    lineHeight: 28,
    color: T.text,
  },
  recordCircleCol: { alignItems: 'center' },
  /** Same footprint for record + stop; layers stacked for cross-fade */
  recButtonSlot: {
    position: 'relative',
    width: 96,
    height: 96,
    alignSelf: 'center',
    marginBottom: 0,
  },
  recBtnLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recPrimaryOuter: {
    borderRadius: 48,
    borderWidth: 4,
    borderColor: T.white,
    shadowColor: T.red,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  recPrimaryInner: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: T.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapHint: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 14,
    color: T.textLight,
    marginTop: 14,
    textAlign: 'center',
  },
  timerBlock: { alignItems: 'center', marginBottom: 8 },
  timerCapHint: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 12,
    lineHeight: 16,
    color: T.textLight,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 2,
  },
  timerBig: {
    fontFamily: 'MontserratAlternates_800ExtraBold',
    fontSize: 48,
    color: T.primary,
    letterSpacing: -2,
  },
  qualityRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  qualityDot: { width: 8, height: 8, borderRadius: 4 },
  qualityText: { fontFamily: 'MontserratAlternates_700Bold', fontSize: 13 },
  qualityTrack: {
    height: 6,
    borderRadius: 6,
    backgroundColor: T.qualityBarTrack,
    marginVertical: 16,
    overflow: 'hidden',
  },
  qualityFill: {
    height: '100%',
    borderRadius: 6,
    backgroundColor: T.primaryLight,
  },
  waveRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, height: 60, marginBottom: 16 },
  waveBar: { width: 3, borderRadius: 2 },
  processingWrap: { flex: 1, paddingHorizontal: 24, justifyContent: 'center' },
  processingInner: { alignItems: 'center', paddingVertical: 40 },
  processingMascot: { marginBottom: 20, alignItems: 'center', justifyContent: 'center' },
  processingTitle: {
    fontFamily: 'MontserratAlternates_800ExtraBold',
    fontSize: 20,
    color: T.primary,
    marginBottom: 8,
    textAlign: 'center',
  },
  processingSub: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 14,
    color: T.textLight,
    textAlign: 'center',
    lineHeight: 22,
  },
  previewHeader: { alignItems: 'center', marginBottom: 24 },
  checkCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: `${T.primaryLight}33`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  previewTitle: {
    fontFamily: 'MontserratAlternates_800ExtraBold',
    fontSize: 20,
    color: T.primary,
    marginBottom: 4,
  },
  previewSub: { fontFamily: 'MontserratAlternates_500Medium', fontSize: 13, color: T.textLight },
  previewCardLabel: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 12,
    color: T.textLight,
    marginBottom: 8,
    letterSpacing: 1,
  },
  previewSampleCaption: {
    fontFamily: 'MontserratAlternates_600SemiBold',
    fontSize: 11,
    color: T.textLight,
    marginBottom: 6,
  },
  previewSampleBody: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
    color: T.text,
    lineHeight: 20,
    marginBottom: 12,
  },
  previewPlayerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: T.bg,
    borderRadius: 14,
    padding: 16,
  },
  previewPlayBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: T.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewFakeWave: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2, height: 36 },
  previewBar: { width: 2.5, borderRadius: 1 },
  previewSaveWrap: { marginTop: 8, alignSelf: 'stretch' },
  doneInner: { alignItems: 'center', paddingVertical: 24 },
  doneCreateWrap: { marginTop: 8, alignSelf: 'stretch', alignItems: 'center' },
  doneTitle: {
    fontFamily: 'MontserratAlternates_800ExtraBold',
    fontSize: 24,
    color: T.primary,
    marginBottom: 8,
    textAlign: 'center',
  },
  doneSub: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 14,
    color: T.textLight,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 28,
    maxWidth: 280,
  },
});
