import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView, Alert,
  KeyboardAvoidingView, Platform, TextInput,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useProfileStore } from '../../store/profileStore';
import KakaInput from '../../components/ui/KakaInput';
import KakaButton from '../../components/ui/KakaButton';
import KakaCard from '../../components/ui/KakaCard';
import { colors, spacing, typography, borderRadius } from '../../config/designSystem';
import { HomeStackParamList } from '../../types';

type Nav = StackNavigationProp<HomeStackParamList>;
type Route = RouteProp<HomeStackParamList, 'ProfileEdit'>;

export default function ProfileEditScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Route>();
  const { profiles, updateProfile, deleteProfile } = useProfileStore();

  const profile = profiles.find((p) => p.profile_id === params.profileId);

  const [childName, setChildName] = useState(profile?.child_name ?? '');
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [pendingAction, setPendingAction] = useState<'save' | 'delete'>('save');

  const requestAction = (action: 'save' | 'delete') => {
    setPendingAction(action);
    setShowPasscode(true);
  };

  const handleConfirm = async () => {
    if (!passcode.trim()) {
      Alert.alert('Hata', 'Şifreyi girin');
      return;
    }
    if (pendingAction === 'save') {
      const ok = await updateProfile(params.profileId, { child_name: childName }, passcode);
      if (ok) {
        Alert.alert('Başarılı', 'Profil güncellendi', [
          { text: 'Tamam', onPress: () => navigation.goBack() },
        ]);
      } else {
        Alert.alert('Hata', 'Güncelleme başarısız. Şifreyi kontrol edin.');
      }
    } else {
      Alert.alert('Profil Silinsin mi?', `${profile?.child_name} profili kalıcı olarak silinecek.`, [
        { text: 'İptal', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            const ok = await deleteProfile(params.profileId, passcode);
            if (ok) navigation.goBack();
            else Alert.alert('Hata', 'Silme başarısız. Şifreyi kontrol edin.');
          },
        },
      ]);
    }
    setPasscode('');
    setShowPasscode(false);
  };

  if (!profile) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.notFound}>Profil bulunamadı</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Profil Düzenle</Text>

          <KakaCard bg={colors.accent} style={styles.card}>
            <KakaInput
              label="Çocuğun Adı"
              value={childName}
              onChangeText={setChildName}
              placeholder="Ad"
            />

            {showPasscode && (
              <>
                <KakaInput
                  label="Ebeveyn Şifresi"
                  value={passcode}
                  onChangeText={setPasscode}
                  placeholder="Şifrenizi girin"
                  secureTextEntry
                />
                <KakaButton
                  title="Onayla"
                  onPress={handleConfirm}
                  variant="primary"
                  size="md"
                  fullWidth
                  style={{ marginBottom: spacing.sm }}
                />
                <KakaButton
                  title="İptal"
                  onPress={() => { setShowPasscode(false); setPasscode(''); }}
                  variant="outline"
                  size="md"
                  fullWidth
                />
              </>
            )}

            {!showPasscode && (
              <View style={styles.buttons}>
                <KakaButton
                  title="Kaydet"
                  onPress={() => requestAction('save')}
                  variant="primary"
                  size="md"
                  style={{ flex: 1 }}
                />
                <KakaButton
                  title="Profili Sil"
                  onPress={() => requestAction('delete')}
                  variant="outline"
                  size="md"
                  style={{ flex: 1, borderColor: colors.error }}
                  textStyle={{ color: colors.error }}
                />
              </View>
            )}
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
});
