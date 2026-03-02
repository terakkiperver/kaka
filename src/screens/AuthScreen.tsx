import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../store/authStore';
import KakaInput from '../components/ui/KakaInput';
import KakaButton from '../components/ui/KakaButton';
import KakaCard from '../components/ui/KakaCard';
import { colors, spacing, typography, borderRadius } from '../config/designSystem';

export default function AuthScreen() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const { signIn, signUp } = useAuthStore();

  const handleAuth = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Hata', 'Lütfen tüm alanları doldurun');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Hata', 'Şifre en az 6 karakter olmalı');
      return;
    }

    setLoading(true);
    const { error } = isLogin
      ? await signIn(email.trim(), password)
      : await signUp(email.trim(), password);
    setLoading(false);

    if (error) {
      Alert.alert('Hata', error);
    } else if (!isLogin) {
      Alert.alert('Başarılı', 'Hesabınız oluşturuldu! E-postanızı onaylayın.');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.logoCircle}>
              <Text style={styles.logoText}>✨</Text>
            </View>
            <Text style={styles.appName}>Kaka</Text>
            <Text style={styles.tagline}>Çocuğunuz için kişisel masallar</Text>
          </View>

          <KakaCard bg={colors.accent} style={styles.card}>
            <Text style={styles.formTitle}>
              {isLogin ? 'Giriş Yap' : 'Hesap Oluştur'}
            </Text>

            <KakaInput
              label="E-posta"
              value={email}
              onChangeText={setEmail}
              placeholder="ornek@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <KakaInput
              label="Şifre"
              value={password}
              onChangeText={setPassword}
              placeholder={isLogin ? 'Şifreniz' : 'En az 6 karakter'}
              secureTextEntry
              autoCapitalize="none"
            />

            <KakaButton
              title={loading ? 'Yükleniyor...' : isLogin ? 'Giriş Yap' : 'Hesap Oluştur'}
              onPress={handleAuth}
              variant="primary"
              size="lg"
              loading={loading}
              fullWidth
              style={styles.submitBtn}
            />

            <TouchableOpacity onPress={() => setIsLogin(!isLogin)} style={styles.switchBtn}>
              <Text style={styles.switchText}>
                {isLogin
                  ? 'Hesabınız yok mu? Kayıt olun'
                  : 'Zaten hesabınız var mı? Giriş yapın'}
              </Text>
            </TouchableOpacity>
          </KakaCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgPink },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: spacing.lg },
  header: { alignItems: 'center', marginBottom: spacing.xl },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.yellow,
    borderWidth: 2.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    shadowColor: colors.primary,
    shadowOffset: { width: 3, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  logoText: { fontSize: 36 },
  appName: {
    fontSize: typography.fontSize['5xl'],
    fontWeight: '900',
    color: colors.primary,
    letterSpacing: 2,
  },
  tagline: {
    fontSize: typography.fontSize.base,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  card: { padding: spacing.xl },
  formTitle: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: '800',
    color: colors.primary,
    marginBottom: spacing.xl,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  submitBtn: { marginTop: spacing.sm },
  switchBtn: { marginTop: spacing.lg, alignItems: 'center' },
  switchText: {
    fontSize: typography.fontSize.sm,
    color: colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
