import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Animated,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useTranslation } from 'react-i18next';
import { useProfileStore } from '../store/profileStore';
import AnimatedPillLgButton from '../components/ui/AnimatedPillLgButton';
import type { NameLocale } from '../types';
import NameLocalePickerModal from '../components/ui/NameLocalePickerModal';
import NeoBrutalMessageModal from '../components/ui/NeoBrutalMessageModal';

const getProfileError = () => useProfileStore.getState().error;

// ─── Icons (modal style) ──────────────────────────────────────────────────────

function PlusIcon({ size = 22, color = '#03594D' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22" fill="none">
      <Path d="M11 3V19M3 11H19" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

function CloseIcon({ size = 20, color = '#03594D' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M1.5 1.5L18.5 18.5M18.5 1.5L1.5 18.5"
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
      />
    </Svg>
  );
}

// ─── ProfileCircle (neo-brutalist, from AccountScreen modal) ──────────────────

function ProfileCircle({
  size,
  bgColor,
  children,
  onPress,
  shadowX = 3,
  shadowY = 4,
}: {
  size: number;
  bgColor: string;
  children: React.ReactNode;
  onPress: () => void;
  shadowX?: number;
  shadowY?: number;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -shadowX] });
  const ty = anim.interpolate({ inputRange: [0, 1], outputRange: [0, shadowY] });

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={() =>
        Animated.timing(anim, { toValue: 1, duration: 80, useNativeDriver: true }).start()
      }
      onPressOut={() =>
        Animated.spring(anim, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 9 }).start()
      }
      activeOpacity={1}
      style={{ paddingLeft: shadowX, paddingBottom: shadowY }}
    >
      <View
        style={{
          position: 'absolute',
          top: shadowY,
          left: 0,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: '#03594D',
        }}
      />
      <Animated.View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bgColor,
          borderWidth: 1,
          borderColor: '#03594D',
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ translateX: tx }, { translateY: ty }],
        }}
      >
        {children}
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── GenderPillButton (from AccountScreen modal) ──────────────────────────────

function GenderPillButton({
  label,
  selected,
  unselectedBg,
  onPress,
}: {
  label: string;
  selected: boolean;
  unselectedBg: string;
  onPress: () => void;
}) {
  const anim = useRef(new Animated.Value(selected ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();
  }, [anim, selected]);

  const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const ty = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

  const onPressIn = () =>
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();
  const onPressOut = () =>
    Animated.spring(anim, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
      style={[styles.langOuter, styles.genderLangOuter]}
    >
      <View style={styles.langShadow} />
      <Animated.View
        style={[
          styles.langFront,
          {
            backgroundColor: selected ? '#03594D' : unselectedBg,
            transform: [{ translateX: tx }, { translateY: ty }],
          },
        ]}
      >
        <Text style={[styles.langLabel, { color: selected ? '#83EEA6' : '#03594D' }]}>{label}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

function formatDateForInput(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function ProfileSetupScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language?.startsWith('tr') ? 'tr-TR' : 'en-US';
  const { createProfile, loading } = useProfileStore();

  const [childName, setChildName] = useState('');
  const [birthDate, setBirthDate] = useState<Date>(new Date(2021, 0, 1));
  const [showBirthDatePicker, setShowBirthDatePicker] = useState(false);
  const birthDatePickerAnim = useRef(new Animated.Value(0)).current;
  const [gender, setGender] = useState<'male' | 'female' | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [showNameLocaleModal, setShowNameLocaleModal] = useState(false);
  const defaultNameLocale: NameLocale = (() => {
    const lng = (i18n.language || '').toLowerCase();
    return lng === 'tr' || lng === 'en' || lng === 'de' || lng === 'es' ? (lng as NameLocale) : 'tr';
  })();
  const [nameLocale, setNameLocale] = useState<NameLocale>(defaultNameLocale);
  const [infoModalVisible, setInfoModalVisible] = useState(false);
  const [infoModalMessage, setInfoModalMessage] = useState('');

  const openNameLocaleModalOnBlur = () => {
    if (!childName.trim()) return;
    setShowNameLocaleModal(true);
  };

  const handlePickPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(t('profile.permissionTitle'), t('profile.permissionGallery'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  const handleBirthDateChange = (_event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') closeBirthDatePicker();
    if (date) setBirthDate(date);
  };

  const openBirthDatePicker = () => {
    Keyboard.dismiss();
    birthDatePickerAnim.setValue(0);
    setShowBirthDatePicker(true);
  };

  const closeBirthDatePicker = () => {
    Animated.timing(birthDatePickerAnim, {
      toValue: 0,
      duration: 170,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setShowBirthDatePicker(false);
    });
  };

  useEffect(() => {
    if (!showBirthDatePicker) return;
    Animated.timing(birthDatePickerAnim, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [showBirthDatePicker, birthDatePickerAnim]);

  const handleCreate = async () => {
    if (!childName.trim()) {
      setInfoModalMessage(t('profile.missingNameShort'));
      setInfoModalVisible(true);
      return;
    }
    if (gender == null) {
      setInfoModalMessage(t('profile.missingGenderShort'));
      setInfoModalVisible(true);
      return;
    }

    const profile = await createProfile({
      child_name: childName.trim(),
      birth_date: formatDateForInput(birthDate),
      gender,
      photo_uri: photoUri ?? undefined,
      name_locale: nameLocale,
    });

    if (profile) {
      navigation.replace('Main');
    } else {
      const detail = getProfileError()?.trim();
      Alert.alert(
        t('storyReader.errorTitle'),
        detail ? `${t('profile.createFailedRetry')}\n\n${detail}` : t('profile.createFailedRetry')
      );
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <TouchableOpacity
        onPress={() =>
          navigation?.canGoBack?.() ? navigation.goBack() : navigation.navigate('Home')
        }
        activeOpacity={0.8}
        style={styles.backBtn}
        accessibilityRole="button"
        accessibilityLabel={t('tokenPurchase.closeA11y')}
      >
        <CloseIcon />
      </TouchableOpacity>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.modalTitle}>{t('profile.newTitle')}</Text>

          <View style={styles.newProfilePhotoWrap}>
            <ProfileCircle
              size={88}
              bgColor="#FFFF95"
              onPress={handlePickPhoto}
              shadowX={3}
              shadowY={4}
            >
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.newProfilePhotoCircleImage} />
              ) : (
                <PlusIcon size={26} />
              )}
            </ProfileCircle>
            <TouchableOpacity onPress={handlePickPhoto} activeOpacity={0.7}>
              <Text style={styles.newProfilePhotoLabel}>
                {photoUri ? t('profile.changePhoto') : t('profile.addPhoto')}
              </Text>
            </TouchableOpacity>
          </View>

          <TextInput
            style={styles.simpleLineInput}
            value={childName}
            onChangeText={setChildName}
            onBlur={openNameLocaleModalOnBlur}
            placeholder={t('profile.childName')}
            placeholderTextColor="rgba(3,89,77,0.45)"
          />

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={openBirthDatePicker}
            style={styles.simpleDateField}
          >
            <Text style={styles.simpleDateText}>{formatDateForInput(birthDate)}</Text>
          </TouchableOpacity>
          {showBirthDatePicker && (
            <Animated.View
              style={[
                styles.birthDatePickerWrap,
                {
                  opacity: birthDatePickerAnim,
                  transform: [
                    {
                      translateY: birthDatePickerAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [12, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              <DateTimePicker
                value={birthDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleBirthDateChange}
                maximumDate={new Date()}
                minimumDate={new Date(2010, 0, 1)}
                locale={dateLocale}
              />
              {Platform.OS === 'ios' && (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={closeBirthDatePicker}
                  style={styles.dateDoneBtn}
                >
                  <Text style={styles.dateDoneBtnText}>{t('common.done')}</Text>
                </TouchableOpacity>
              )}
            </Animated.View>
          )}

          <View style={styles.genderButtonRow}>
            <GenderPillButton
              label={t('profile.genderMale')}
              selected={gender === 'male'}
              unselectedBg="#FFFF95"
              onPress={() => setGender('male')}
            />
            <GenderPillButton
              label={t('profile.genderFemale')}
              selected={gender === 'female'}
              unselectedBg="#FCCDDC"
              onPress={() => setGender('female')}
            />
          </View>

          <AnimatedPillLgButton
            title={loading ? t('profile.creating') : t('profile.create')}
            onPress={handleCreate}
            variant="yellow"
            loading={loading}
            style={styles.modalCreateOuter}
            fullWidth
            textStyle={styles.modalCreateText}
          />
        </ScrollView>
      </KeyboardAvoidingView>

      <NameLocalePickerModal
        visible={showNameLocaleModal}
        value={nameLocale}
        onClose={() => setShowNameLocaleModal(false)}
        onSelect={(locale) => {
          setNameLocale(locale);
          setShowNameLocaleModal(false);
        }}
      />

      <NeoBrutalMessageModal
        visible={infoModalVisible}
        title={t('profile.missingInfoTitle')}
        message={infoModalMessage}
        onDismiss={() => setInfoModalVisible(false)}
      />
    </SafeAreaView>
  );
}

// ─── Styles (modal design, background #FAFBF7) ─────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#FAFBF7',
  },
  scroll: {
    flexGrow: 1,
    padding: 28,
    paddingTop: 64,
    paddingBottom: 44,
  },
  backBtn: {
    position: 'absolute',
    right: 24,
    top: 72,
    zIndex: 10,
    opacity: 0.9,
  },
  modalTitle: {
    fontFamily: 'MontserratAlternates_900Black',
    fontSize: 22,
    color: '#03594D',
    marginBottom: 22,
  },
  newProfilePhotoWrap: {
    alignItems: 'center',
    marginBottom: 20,
  },
  newProfilePhotoCircleImage: {
    width: 84,
    height: 84,
    borderRadius: 42,
  },
  newProfilePhotoLabel: {
    marginTop: 8,
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 12,
    color: '#03594D',
  },
  simpleLineInput: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(3,89,77,0.35)',
    paddingVertical: 10,
    marginBottom: 16,
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 15,
    color: '#03594D',
  },
  simpleDateField: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(3,89,77,0.35)',
    paddingVertical: 12,
    marginBottom: 10,
  },
  simpleDateText: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 15,
    color: '#03594D',
  },
  dateDoneBtn: {
    alignSelf: 'flex-end',
    marginBottom: 10,
  },
  dateDoneBtnText: {
    fontFamily: 'MontserratAlternates_600SemiBold',
    fontSize: 13,
    color: '#03594D',
  },
  birthDatePickerWrap: {
    marginTop: 2,
  },
  genderButtonRow: {
    flexDirection: 'row',
    gap: 10,
    marginVertical: 8,
    marginBottom: 20,
    justifyContent: 'center',
  },
  langOuter: {
    paddingLeft: 2,
    paddingBottom: 4,
    width: 120,
  },
  genderLangOuter: {
    width: 120,
  },
  langShadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 2,
    bottom: 0,
    borderRadius: 999,
    backgroundColor: '#03594D',
  },
  langFront: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#03594D',
  },
  langLabel: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
    color: '#03594D',
  },
  modalCreateOuter: {
    paddingLeft: 5,
    paddingBottom: 4,
    marginTop: 8,
  },
  modalCreateShadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 5,
    bottom: 0,
    borderRadius: 50,
    backgroundColor: '#03594D',
  },
  modalCreateFront: {
    paddingVertical: 14,
    borderRadius: 50,
    backgroundColor: '#FEC067',
    borderWidth: 1,
    borderColor: '#03594D',
    alignItems: 'center',
  },
  modalCreateText: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 14,
    color: '#03594D',
  },
});
