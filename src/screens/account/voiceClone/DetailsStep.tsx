import React from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import NeoBrutalPillButton, { NEO_BRUTAL_GREEN } from '../../../components/ui/NeoBrutalPillButton';
import StoryFormAnimatedPill from '../../../components/ui/StoryFormAnimatedPill';
import SettingsLangPillButton, { FlagDE, FlagEN, FlagES, FlagTR } from '../../../components/ui/SettingsLangPillButton';
import { voiceCloneTheme as T } from './voiceCloneTheme';
import { CheckIcon } from './icons';
import type { SampleLanguage } from './types';

type Gender = 'male' | 'female' | 'neutral';
type Age = 'young' | 'middle' | 'old';

export function DetailsStep({
  voiceName,
  setVoiceName,
  voiceDescription,
  setVoiceDescription,
  gender,
  setGender,
  age,
  setAge,
  rightsConfirmed,
  setRightsConfirmed,
  sampleLanguage,
  setSampleLanguage,
  onSubmit,
  busy,
}: {
  voiceName: string;
  setVoiceName: (s: string) => void;
  voiceDescription: string;
  setVoiceDescription: (s: string) => void;
  gender: Gender;
  setGender: (g: Gender) => void;
  age: Age;
  setAge: (a: Age) => void;
  rightsConfirmed: boolean;
  setRightsConfirmed: (v: boolean) => void;
  sampleLanguage: SampleLanguage;
  setSampleLanguage: (l: SampleLanguage) => void;
  onSubmit: () => void;
  busy: boolean;
}) {
  const { t } = useTranslation();
  return (
    <ScrollView
      contentContainerStyle={ds.scrollPad}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Text style={ds.heading}>{t('voiceClone.detailsTitle')}</Text>
      <Text style={ds.label}>{t('voiceClone.fieldName')}</Text>
      <TextInput
        style={ds.input}
        value={voiceName}
        onChangeText={setVoiceName}
        placeholderTextColor={`${T.textLight}99`}
        placeholder={t('voiceClone.fieldName')}
      />
      <Text style={ds.label}>{t('voiceClone.fieldDescription')}</Text>
      <TextInput
        style={[ds.input, ds.inputMulti]}
        value={voiceDescription}
        onChangeText={setVoiceDescription}
        placeholderTextColor={`${T.textLight}99`}
        multiline
      />
      <Text style={ds.label}>{t('voiceClone.genderLabel')}</Text>
      <View style={ds.pillsWrap}>
        {(['male', 'female', 'neutral'] as const).map((g) => (
          <StoryFormAnimatedPill
            key={g}
            label={
              g === 'male' ? t('voiceClone.genderMale') : g === 'female' ? t('voiceClone.genderFemale') : t('voiceClone.genderNeutral')
            }
            selected={gender === g}
            onPress={() => setGender(g)}
            unselectedBackgroundColor="#FFFF95"
          />
        ))}
      </View>
      <Text style={ds.label}>{t('voiceClone.ageLabel')}</Text>
      <View style={ds.pillsWrap}>
        {(['young', 'middle', 'old'] as const).map((a) => (
          <StoryFormAnimatedPill
            key={a}
            label={a === 'young' ? t('voiceClone.ageYoung') : a === 'middle' ? t('voiceClone.ageMiddle') : t('voiceClone.ageOld')}
            selected={age === a}
            onPress={() => setAge(a)}
            unselectedBackgroundColor="#FFFF95"
          />
        ))}
      </View>
      <Text style={ds.label}>{t('voiceClone.voiceLanguageLabel')}</Text>
      <Text style={ds.hint}>{t('voiceClone.voiceLanguageHint')}</Text>
      <View style={ds.langRow}>
        <SettingsLangPillButton
          compact
          label={t('account.langLabelEn')}
          FlagComp={FlagEN}
          selected={sampleLanguage === 'en'}
          onPress={() => setSampleLanguage('en')}
        />
        <SettingsLangPillButton
          compact
          label={t('account.langLabelEs')}
          FlagComp={FlagES}
          selected={sampleLanguage === 'es'}
          onPress={() => setSampleLanguage('es')}
        />
        <SettingsLangPillButton
          compact
          label={t('account.langLabelDe')}
          FlagComp={FlagDE}
          selected={sampleLanguage === 'de'}
          onPress={() => setSampleLanguage('de')}
        />
        <SettingsLangPillButton
          compact
          label={t('account.langLabelTr')}
          FlagComp={FlagTR}
          selected={sampleLanguage === 'tr'}
          onPress={() => setSampleLanguage('tr')}
        />
      </View>
      <Pressable
        style={ds.rights}
        onPress={() => setRightsConfirmed(!rightsConfirmed)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: rightsConfirmed }}
      >
        <View style={[ds.cb, rightsConfirmed && ds.cbOn]}>{rightsConfirmed ? <Text style={ds.cbMark}>✓</Text> : null}</View>
        <Text style={ds.rightsTxt}>{t('voiceClone.rightsLabel')}</Text>
      </Pressable>
      <View style={ds.finishWrap}>
        <NeoBrutalPillButton
          label={t('voiceClone.finish')}
          onPress={onSubmit}
          disabled={!voiceName.trim() || !rightsConfirmed}
          loading={busy}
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

const ds = StyleSheet.create({
  scrollPad: { paddingHorizontal: 24, paddingBottom: 40, paddingTop: 8 },
  heading: {
    fontFamily: 'MontserratAlternates_800ExtraBold',
    fontSize: 20,
    color: T.primary,
    marginBottom: 20,
  },
  label: {
    fontFamily: 'MontserratAlternates_600SemiBold',
    fontSize: 13,
    color: T.primary,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: `${T.textLight}55`,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 15,
    color: T.text,
    marginBottom: 16,
    backgroundColor: T.cardBg,
  },
  inputMulti: { minHeight: 88, textAlignVertical: 'top' },
  /** Same rhythm as StoryFormScreen `pillsWrap` */
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    rowGap: 14,
    columnGap: 16,
    marginBottom: 16,
  },
  rights: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 24 },
  hint: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 12,
    color: T.textLight,
    lineHeight: 18,
    marginBottom: 8,
  },
  langRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  cb: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: T.primary,
    marginTop: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cbOn: { backgroundColor: T.primary },
  cbMark: { color: T.white, fontSize: 14, fontWeight: '700' },
  rightsTxt: {
    flex: 1,
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
    color: T.text,
    lineHeight: 20,
  },
  finishWrap: { marginTop: 4, alignSelf: 'stretch' },
});
