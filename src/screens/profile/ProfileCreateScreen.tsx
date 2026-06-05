import React, { useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Alert, KeyboardAvoidingView, Platform, TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useProfileStore } from '../../store/profileStore';
import KakaInput from '../../components/ui/KakaInput';
import AnimatedPillLgButton from '../../components/ui/AnimatedPillLgButton';
import RadioGroup from '../../components/ui/RadioGroup';
import KakaCard from '../../components/ui/KakaCard';
import { colors, spacing, typography } from '../../config/designSystem';
import { HomeStackParamList, type NameLocale } from '../../types';
import i18n from '../../i18n';

type Nav = StackNavigationProp<HomeStackParamList>;

function ChevronLeft() {
  return (
    <Svg width={40} height={40} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15 18l-6-6 6-6"
        stroke={colors.primary}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function ProfileCreateScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const { createProfile, loading } = useProfileStore();

  const [childName, setChildName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [langDev, setLangDev] = useState('');
  const [thinkStyle, setThinkStyle] = useState('');
  const defaultNameLocale: NameLocale = (() => {
    const lng = (i18n.language || '').toLowerCase();
    return lng === 'tr' || lng === 'en' || lng === 'de' || lng === 'es' ? (lng as NameLocale) : 'tr';
  })();
  const [nameLocale, setNameLocale] = useState<NameLocale>(defaultNameLocale);

  const langOptions = useMemo(
    () => [
      { value: 'developing', label: t('profile.devDeveloping') },
      { value: 'average', label: t('profile.devAverage') },
      { value: 'advanced', label: t('profile.devAdvanced') },
    ],
    [t]
  );

  const thinkOptions = useMemo(
    () => [
      { value: 'concrete', label: t('profile.thinkConcrete') },
      { value: 'abstract', label: t('profile.thinkAbstract') },
      { value: 'mixed', label: t('profile.thinkMixed') },
    ],
    [t]
  );

  const nameLocaleOptions = useMemo(
    () => [
      { value: 'tr', label: t('profile.nameLocaleTr') },
      { value: 'en', label: t('profile.nameLocaleEn') },
      { value: 'de', label: t('profile.nameLocaleDe') },
      { value: 'es', label: t('profile.nameLocaleEs') },
    ],
    [t]
  );

  const handleCreate = async () => {
    if (!childName.trim()) {
      Alert.alert(t('storyReader.errorTitle'), t('profile.missingName'));
      return;
    }
    if (!birthDate.trim()) {
      Alert.alert(t('storyReader.errorTitle'), t('profile.missingBirthDate'));
      return;
    }

    const profile = await createProfile({
      child_name: childName.trim(),
      birth_date: birthDate.trim(),
      language_development: langDev || undefined,
      thinking_style: thinkStyle || undefined,
      name_locale: nameLocale,
    });

    if (profile) {
      Alert.alert(t('profile.successTitle'), t('profile.createSuccess', { name: profile.child_name }), [
        { text: t('common.done'), onPress: () => navigation.goBack() },
      ]);
    } else {
      Alert.alert(t('storyReader.errorTitle'), t('profile.createFailed'));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        activeOpacity={0.8}
        style={styles.backBtn}
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
      >
        <ChevronLeft />
      </TouchableOpacity>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>{t('profile.newTitle')}</Text>
          <Text style={styles.subtitle}>{t('profile.createSubtitle')}</Text>

          <KakaCard bg={colors.accent} style={styles.card}>
            <KakaInput
              label={t('profile.childNameStar')}
              value={childName}
              onChangeText={setChildName}
              placeholder={t('profile.nameExample')}
            />
            <KakaInput
              label={t('profile.birthDateStar')}
              value={birthDate}
              onChangeText={setBirthDate}
              placeholder={t('profile.birthPlaceholder')}
              keyboardType="numbers-and-punctuation"
            />

            <RadioGroup
              label={t('profile.nameLocaleLabel')}
              value={nameLocale}
              onChange={(v) => setNameLocale(v as NameLocale)}
              options={nameLocaleOptions}
            />
            <Text style={styles.localeHint}>{t('profile.nameLocaleHint')}</Text>

            <RadioGroup
              label={t('profile.langDevelopment')}
              value={langDev}
              onChange={setLangDev}
              options={langOptions}
            />

            <RadioGroup
              label={t('profile.thinkingStyle')}
              value={thinkStyle}
              onChange={setThinkStyle}
              options={thinkOptions}
            />

            <View style={styles.buttons}>
              <AnimatedPillLgButton
                title={t('common.cancel')}
                onPress={() => navigation.goBack()}
                variant="outline"
                style={{ flex: 1 }}
              />
              <AnimatedPillLgButton
                title={t('profile.createProfile')}
                onPress={handleCreate}
                variant="primary"
                loading={loading}
                style={{ flex: 1 }}
              />
            </View>
          </KakaCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgPink },
  backBtn: {
    position: 'absolute',
    left: spacing.lg,
    top: spacing.sm,
    zIndex: 10,
    opacity: 0.9,
  },
  scroll: {
    padding: spacing.lg,
    paddingTop: 56,
    paddingBottom: spacing.xxxl,
  },
  title: {
    fontSize: typography.fontSize['3xl'],
    fontWeight: '900',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: typography.fontSize.base,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },
  card: { padding: spacing.xl },
  buttons: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  localeHint: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    marginTop: -spacing.xs,
    marginBottom: spacing.sm,
  },
});
