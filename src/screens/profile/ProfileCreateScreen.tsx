import React, { useState } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useProfileStore } from '../../store/profileStore';
import KakaInput from '../../components/ui/KakaInput';
import KakaButton from '../../components/ui/KakaButton';
import RadioGroup from '../../components/ui/RadioGroup';
import KakaCard from '../../components/ui/KakaCard';
import { colors, spacing, typography } from '../../config/designSystem';
import { HomeStackParamList } from '../../types';

type Nav = StackNavigationProp<HomeStackParamList>;

export default function ProfileCreateScreen() {
  const navigation = useNavigation<Nav>();
  const { createProfile, loading } = useProfileStore();

  const [childName, setChildName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [langDev, setLangDev] = useState('');
  const [thinkStyle, setThinkStyle] = useState('');

  const handleCreate = async () => {
    if (!childName.trim()) {
      Alert.alert('Hata', 'Çocuğun adını girin');
      return;
    }
    if (!birthDate.trim()) {
      Alert.alert('Hata', 'Doğum tarihini girin (YYYY-AA-GG)');
      return;
    }

    const profile = await createProfile({
      child_name: childName.trim(),
      birth_date: birthDate.trim(),
      language_development: langDev || undefined,
      thinking_style: thinkStyle || undefined,
    });

    if (profile) {
      Alert.alert('Başarılı', `${profile.child_name} için profil oluşturuldu!`, [
        { text: 'Tamam', onPress: () => navigation.goBack() },
      ]);
    } else {
      Alert.alert('Hata', 'Profil oluşturulamadı. Tekrar deneyin.');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Yeni Profil</Text>
          <Text style={styles.subtitle}>Çocuğunuz için bir profil oluşturun</Text>

          <KakaCard bg={colors.accent} style={styles.card}>
            <KakaInput
              label="Çocuğun Adı *"
              value={childName}
              onChangeText={setChildName}
              placeholder="örn: Elif"
            />
            <KakaInput
              label="Doğum Tarihi *"
              value={birthDate}
              onChangeText={setBirthDate}
              placeholder="YYYY-AA-GG (örn: 2019-05-15)"
              keyboardType="numbers-and-punctuation"
            />

            <RadioGroup
              label="Dil Gelişimi"
              value={langDev}
              onChange={setLangDev}
              options={[
                { value: 'developing', label: 'Gelişiyor' },
                { value: 'average', label: 'Ortalama' },
                { value: 'advanced', label: 'İleri' },
              ]}
            />

            <RadioGroup
              label="Düşünme Stili"
              value={thinkStyle}
              onChange={setThinkStyle}
              options={[
                { value: 'concrete', label: 'Somut' },
                { value: 'abstract', label: 'Soyut' },
                { value: 'mixed', label: 'Karma' },
              ]}
            />

            <View style={styles.buttons}>
              <KakaButton
                title="İptal"
                onPress={() => navigation.goBack()}
                variant="outline"
                size="md"
                style={{ flex: 1 }}
              />
              <KakaButton
                title="Profil Oluştur"
                onPress={handleCreate}
                variant="primary"
                size="md"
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
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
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
});
