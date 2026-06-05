import React, { useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView, Alert,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useProfileStore } from '../../store/profileStore';
import KakaInput from '../../components/ui/KakaInput';
import AnimatedPillLgButton from '../../components/ui/AnimatedPillLgButton';
import KakaCard from '../../components/ui/KakaCard';
import RadioGroup from '../../components/ui/RadioGroup';
import { colors, spacing, typography, borderRadius } from '../../config/designSystem';
import { HomeStackParamList, type NameLocale } from '../../types';
import i18n from '../../i18n';

type Nav = StackNavigationProp<HomeStackParamList>;
type Route = RouteProp<HomeStackParamList, 'ProfileEdit'>;

export default function ProfileEditScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Route>();
  const { profiles, updateProfile, deleteProfile } = useProfileStore();

  const profile = profiles.find((p) => p.profile_id === params.profileId);

  const [childName, setChildName] = useState(profile?.child_name ?? '');
  const initialLocale: NameLocale = (() => {
    const fromProfile = profile?.name_locale;
    if (fromProfile === 'tr' || fromProfile === 'en' || fromProfile === 'de' || fromProfile === 'es') {
      return fromProfile;
    }
    const lng = (i18n.language || '').toLowerCase();
    return lng === 'tr' || lng === 'en' || lng === 'de' || lng === 'es' ? (lng as NameLocale) : 'tr';
  })();
  const [nameLocale, setNameLocale] = useState<NameLocale>(initialLocale);

  const nameLocaleOptions = useMemo(
    () => [
      { value: 'tr', label: t('profile.nameLocaleTr') },
      { value: 'en', label: t('profile.nameLocaleEn') },
      { value: 'de', label: t('profile.nameLocaleDe') },
      { value: 'es', label: t('profile.nameLocaleEs') },
    ],
    [t]
  );

  const handleSave = async () => {
    const ok = await updateProfile(params.profileId, { child_name: childName, name_locale: nameLocale });
    if (ok) {
      Alert.alert(t('profile.successTitle'), t('profile.updated'), [
        { text: t('common.done'), onPress: () => navigation.goBack() },
      ]);
    } else {
      Alert.alert(t('storyReader.errorTitle'), t('profile.updateFailed'));
    }
  };

  const handleDelete = () => {
    Alert.alert(
      t('profile.deleteConfirmTitle'),
      t('profile.deleteConfirmBody', { name: profile?.child_name ?? '' }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('profile.delete'),
          style: 'destructive',
          onPress: async () => {
            const ok = await deleteProfile(params.profileId);
            if (ok) navigation.goBack();
            else Alert.alert(t('storyReader.errorTitle'), t('profile.deleteFailed'));
          },
        },
      ]
    );
  };

  if (!profile) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.notFound}>{t('profile.notFound')}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>{t('profile.editTitle')}</Text>

          <KakaCard bg={colors.accent} style={styles.card}>
            <KakaInput
              label={t('profile.childName')}
              value={childName}
              onChangeText={setChildName}
              placeholder={t('profile.nameShort')}
            />

            <RadioGroup
              label={t('profile.nameLocaleLabel')}
              value={nameLocale}
              onChange={(v) => setNameLocale(v as NameLocale)}
              options={nameLocaleOptions}
            />
            <Text style={styles.localeHint}>{t('profile.nameLocaleHint')}</Text>

            <View style={styles.buttons}>
              <AnimatedPillLgButton
                title={t('profile.save')}
                onPress={handleSave}
                variant="primary"
                style={{ flex: 1 }}
              />
              <AnimatedPillLgButton
                title={t('profile.deleteProfile')}
                onPress={handleDelete}
                variant="outline"
                style={{ flex: 1, borderColor: colors.error }}
                textStyle={{ color: colors.error }}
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
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  title: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: '900',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: spacing.xl,
  },
  card: { padding: spacing.xl },
  buttons: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  notFound: { padding: spacing.xl, color: colors.textPrimary, fontSize: typography.fontSize.lg },
  localeHint: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    marginTop: -spacing.xs,
    marginBottom: spacing.sm,
  },
});
