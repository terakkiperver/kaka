import React, { useState, useRef, useEffect, useCallback, type ComponentType } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  TextInput,
  Animated,
  Alert,
  Linking,
  Platform,
  Image,
  Dimensions,
  Keyboard,
} from 'react-native';

/** Account bottom-sheet seçenek alanı: kısa içerikte dikey ortalama */
const MODAL_OPTIONS_CENTER_MIN_H = Math.max(200, Math.round(Dimensions.get('window').height * 0.2));
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CommonActions, useFocusEffect, useNavigation } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import Slider from '@react-native-community/slider';
import { useTranslation } from 'react-i18next';
import SettingsLangPillButton, { FlagDE, FlagEN, FlagES, FlagTR } from '../../components/ui/SettingsLangPillButton';
import AnimatedPillLgButton from '../../components/ui/AnimatedPillLgButton';
import BottomSheetModal from '../../components/ui/BottomSheetModal';
import NeoBrutalConfirmModal from '../../components/ui/NeoBrutalConfirmModal';
import NeoBrutalMessageModal from '../../components/ui/NeoBrutalMessageModal';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { requestInAppReviewIfAvailable } from '../../utils/storeReview';
import { useAuthStore } from '../../store/authStore';
import { useProfileStore } from '../../store/profileStore';
import { environment } from '../../config/environment';
import { deleteAllMyData } from '../../lib/supabaseApi';
import { useStoryStore } from '../../store/storyStore';
import { useTokenStore } from '../../store/tokenStore';
import { clearLocalUserData } from '../../utils/clearLocalUserData';
import { useHomeTourStore } from '../../store/homeTourStore';
import { useLibraryTourStore } from '../../store/libraryTourStore';
import i18n, {
  getForeignTargetLanguage,
  getStoryLanguage,
  setAppLanguage,
  setStoryForeignLanguage,
  setStoryMainLanguage,
  PRIMARY_STORY_LANG_CODES,
  STORY_LANG_CODES,
  type StoryContentLanguage,
} from '../../i18n';
import { Audio } from 'expo-av';
import { VOICE_CATALOG } from '../../constants/voiceCatalog';
import { GROK_VOICE_CATALOG } from '../../constants/grokVoiceCatalog';
import { colors } from '../../config/designSystem';
import { features } from '../../config/features';
import type { NameLocale } from '../../types';

// ─── SVG Icons ───────────────────────────────────────────────────────────────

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

function ChevronRightIcon({ color = '#03594D', size = 10 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size * 1.4} viewBox="0 0 10 14" fill="none">
      <Path
        d="M1 1L8 7L1 13"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function PlusIcon({ size = 22, color = '#03594D' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22" fill="none">
      <Path
        d="M11 3V19M3 11H19"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

// ─── Neo-brutalist Profile Circle ────────────────────────────────────────────

function ProfileCircle({
  size,
  bgColor,
  children,
  onPress,
  shadowX = 4,
  shadowY = 5,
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
    Animated.spring(anim, { toValue: selected ? 1 : 0, useNativeDriver: true, speed: 22, bounciness: 9 }).start();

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

const IMAGE_STYLE_OPTIONS = [
  {
    labelKey: 'account.imageStyle3dToy',
    value: '3d_toy',
    stylePrompt:
      'Style: Cute 3D toy style, high-quality plastic texture, soft rounded shapes, studio lighting, vivid colors, playful 3D render aesthetic, high resolution, no text, no words, no letters.',
  },
  {
    labelKey: 'account.imageStylePopupBook',
    value: 'popup_book',
    stylePrompt:
      'Style: Pop-up book style, layered cardboard cutouts, folded paper depth, soft shadows, 3D storybook page, warm colors, no text.',
  },
  {
    labelKey: 'account.imageStyleOrigami',
    value: 'origami',
    stylePrompt:
      'Style: Origami paper fold style, geometric folded shapes, crisp paper edges, solid colored paper, angular characters, clean minimal composition, no text.',
  },
  {
    labelKey: 'account.imageStyleClaymation',
    value: 'claymation',
    stylePrompt:
      'Style: Adorably handcrafted claymation style, soft modeling clay textures, finger-pressed details, stop-motion animation aesthetic, vibrant colors, no text, no words, no letters.',
  },
  {
    labelKey: 'account.imageStyleRetroCartoon',
    value: 'retro_cartoon',
    stylePrompt:
      'Style: Vintage 1970s cartoon aesthetic, warm retro tones, hand-drawn cel animation style, classic storybook feel, subtle grainy texture, no text, no words, no letters.',
  },
] as const;

export type ImageStyleValue = (typeof IMAGE_STYLE_OPTIONS)[number]['value'];
export const IMAGE_STYLE_STORAGE_KEY = '@image_style';
/** Persisted 1-3: realistic / mild fantasy / full fantasy (must match story API). */
export const FANTASY_LEVEL_STORAGE_KEY = '@fantasy_level';
/** `inside` | `outside` — matches API `story_participation`. Default `outside` (narrator / third person). */
export const STORY_PERSPECTIVE_STORAGE_KEY = '@story_perspective';
export type StoryPerspectiveParticipation = 'inside' | 'outside';

/** Per-language AsyncStorage key for selected ElevenLabs voice_id. */
export const voiceStorageKey = (lang: StoryContentLanguage) =>
  `@kaka/narration_elevenlabs_voice_id.${lang}`;

/** Per-language key for xAI Grok narrator (`eve` | `leo`). */
export const grokVoiceStorageKey = (lang: StoryContentLanguage) =>
  `@kaka/narration_xai_voice_id.${lang}`;

const GROK_VOICE_IDS = new Set(['eve', 'leo']);

export async function getSelectedXaiVoiceIdForLang(lang: StoryContentLanguage): Promise<string> {
  const saved = await AsyncStorage.getItem(grokVoiceStorageKey(lang));
  const v = (saved ?? '').trim().toLowerCase();
  if (GROK_VOICE_IDS.has(v)) return v;
  return 'eve';
}

export async function getSelectedVoiceIdForLang(lang: StoryContentLanguage): Promise<string> {
  const saved = await AsyncStorage.getItem(voiceStorageKey(lang));
  return saved || VOICE_CATALOG[lang][0].elevenVoiceId;
}

const FANTASY_SCALE_KEYS = [
  'account.fantasyScale1',
  'account.fantasyScale2',
  'account.fantasyScale3',
] as const;

const STORY_LANG_FLAG: Record<StoryContentLanguage, ComponentType> = {
  en: FlagEN,
  tr: FlagTR,
  de: FlagDE,
  es: FlagES,
};

function SettingsOptionButton({
  label,
  selected,
  onPress,
  disabled = false,
  disabledColor,
  FlagComp,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  disabledColor?: string;
  /** App language pills ile aynı bayrak slotu (story language modalları) */
  FlagComp?: ComponentType;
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

  const onPressIn = () => {
    if (disabled) return;
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();
  };
  const onPressOut = () => {
    if (disabled) return;
    Animated.spring(anim, { toValue: selected ? 1 : 0, useNativeDriver: true, speed: 22, bounciness: 9 }).start();
  };

  const unselectedBg = disabledColor ?? '#FFFF95';

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
      disabled={disabled}
      style={[styles.langOuter, styles.settingsOptionOuter, disabled && { opacity: 0.8 }]}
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
        {FlagComp ? (
          <View style={styles.optionFlagSlot}>
            <FlagComp />
          </View>
        ) : null}
        <Text style={[styles.langLabel, { color: selected ? '#83EEA6' : '#03594D' }]}>{label}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Voice option button (with gender subtitle + play indicator) ─────────────

function VoiceOptionButton({
  displayName,
  gender,
  selected,
  playing,
  onPress,
}: {
  displayName: string;
  gender: 'male' | 'female';
  selected: boolean;
  playing: boolean;
  onPress: () => void;
}) {
  const anim = useRef(new Animated.Value(selected ? 1 : 0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();
  }, [anim, selected]);

  useEffect(() => {
    if (playing) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 0.92, duration: 400, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
        ]),
      );
      loop.start();
      return () => loop.stop();
    }
    pulseAnim.setValue(1);
  }, [playing, pulseAnim]);

  const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const ty = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={1}
      style={[styles.langOuter, styles.settingsOptionOuter]}
    >
      <View style={styles.langShadow} />
      <Animated.View
        style={[
          styles.langFront,
          {
            backgroundColor: selected ? '#03594D' : '#FFFF95',
            transform: [{ translateX: tx }, { translateY: ty }, { scale: pulseAnim }],
          },
        ]}
      >
        <Text style={[styles.langLabel, { color: selected ? '#83EEA6' : '#03594D' }]}>
          {displayName}
        </Text>
        <View style={styles.voiceMetaRow}>
          {playing ? (
            <Text style={[styles.voiceMetaIcon, { color: selected ? '#83EEA6' : '#03594D' }]}>♪</Text>
          ) : null}
          <Text style={[styles.voiceMetaIcon, { color: selected ? '#83EEA6' : '#03594D' }]}>
            {gender === 'male' ? '♂' : '♀'}
          </Text>
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Sign-out button ──────────────────────────────────────────────────────────

function SignOutButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const anim = useRef(new Animated.Value(0)).current;
  const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -3] });
  const ty = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 5] });

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={() =>
        Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start()
      }
      onPressOut={() =>
        Animated.spring(anim, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 9 }).start()
      }
      activeOpacity={1}
      style={styles.signOutOuter}
    >
      <View style={styles.signOutShadow} />
      <Animated.View
        style={[styles.signOutFront, { transform: [{ translateX: tx }, { translateY: ty }] }]}
      >
        <Text style={styles.signOutText}>{t('account.signOut')}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Settings Row ─────────────────────────────────────────────────────────────

function SettingsRow({
  label,
  subtitle,
  onPress,
  showDivider = false,
  destructive = false,
}: {
  label: string;
  subtitle?: string;
  onPress: () => void;
  showDivider?: boolean;
  destructive?: boolean;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -1] });
  const ty = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 2] });

  return (
    <>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={() =>
          Animated.timing(anim, { toValue: 1, duration: 80, useNativeDriver: true }).start()
        }
        onPressOut={() =>
          Animated.spring(anim, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 9 }).start()
        }
        activeOpacity={1}
        style={styles.settingsRow}
      >
        <View style={styles.settingsRowLeft}>
          <Text
            style={[
              styles.settingsRowLabel,
              destructive && styles.settingsRowLabelDestructive,
              { fontFamily: 'MontserratAlternates_600SemiBold' },
            ]}
          >
            {label}
          </Text>
        </View>
        <View style={styles.settingsRowRight}>
          {subtitle ? <Text style={[styles.settingsRowSub, styles.settingsRowSubInline]}>{subtitle}</Text> : null}
        {/* Orange neo-brutalist arrow — hafif gölge */}
          <View style={{ paddingLeft: 1, paddingBottom: 1 }}>
            <View
              style={{
                position: 'absolute',
                top: 2,
                left: 0,
                width: 24,
                height: 24,
                borderRadius: 15,
                backgroundColor: '#03594D',
              }}
            />
            <Animated.View
              style={{
                width: 24,
                height: 24,
                borderRadius: 15,
                backgroundColor: '#FEC067',
                borderWidth: 1,
                borderColor: '#03594D',
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ translateX: tx }, { translateY: ty }],
              }}
            >
              <ChevronRightIcon size={7.5} />
            </Animated.View>
          </View>
        </View>
      </TouchableOpacity>
      {showDivider && <View style={styles.divider} />}
    </>
  );
}

// ─── Neo-brutalist card wrapper ───────────────────────────────────────────────

function NeoCard({
  children,
  bg = '#F9FAFB',
  style,
  frontStyle,
  noShadow = false,
  noBorder = false,
}: {
  children: React.ReactNode;
  bg?: string;
  style?: object;
  frontStyle?: object;
  noShadow?: boolean;
  noBorder?: boolean;
}) {
  return (
    <View style={[noShadow ? null : styles.neoCardOuter, style]}>
      {!noShadow && <View style={styles.neoCardShadow} />}
      <View style={[styles.neoCardFront, { backgroundColor: bg }, noBorder && { borderWidth: 0 }, frontStyle]}>{children}</View>
    </View>
  );
}

// ─── ProfNew form helpers ────────────────────────────────────────────────────

function formatBirthDateValue(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatBirthDateLabel(date: Date, language: string) {
  const normalized = (language || '').toLowerCase();
  const locale = normalized.startsWith('tr')
    ? 'tr-TR'
    : normalized.startsWith('de')
      ? 'de-DE'
      : normalized.startsWith('es')
        ? 'es-ES'
        : 'en-US';
  return date.toLocaleDateString(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function parseBirthDate(value?: string): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function SimpleLineInput({
  value,
  onChangeText,
  placeholder,
  onBlur,
}: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  onBlur?: () => void;
}) {
  return (
    <TextInput
      style={styles.simpleLineInput}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="rgba(3,89,77,0.45)"
      onBlur={onBlur}
    />
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AccountScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<any>();
  const { user, signOut } = useAuthStore();
  const { profiles, createProfile, loading: profileLoading } = useProfileStore();
  const [showDeleteDataConfirm, setShowDeleteDataConfirm] = useState(false);
  const [deletingMyData, setDeletingMyData] = useState(false);
  const addTokens = useTokenStore((s) => s.addTokens);
  const hydrateTokens = useTokenStore((s) => s.hydrate);

  const [activeProfileIdx, setActiveProfileIdx] = useState(0);
  const [showProfVenModal, setShowProfVenModal] = useState(false);
  const [showProfNewModal, setShowProfNewModal] = useState(false);
  const [isEditProfileMode, setIsEditProfileMode] = useState(false);
  const [newChildName, setNewChildName] = useState('');
  const [newBirthDate, setNewBirthDate] = useState<Date | null>(null);
  const [showBirthDatePicker, setShowBirthDatePicker] = useState(false);
  const birthDatePickerAnim = useRef(new Animated.Value(0)).current;
  const [newGender, setNewGender] = useState<'male' | 'female' | null>(null);
  const [newPhotoUri, setNewPhotoUri] = useState<string | null>(null);
  const [showNameLocaleModal, setShowNameLocaleModal] = useState(false);
  const defaultNameLocale: NameLocale = (() => {
    const lng = (i18n.language || '').toLowerCase();
    return lng === 'tr' || lng === 'en' || lng === 'de' || lng === 'es' ? (lng as NameLocale) : 'tr';
  })();
  const [newNameLocale, setNewNameLocale] = useState<NameLocale>(defaultNameLocale);
  const [nameLocaleNeedsConfirm, setNameLocaleNeedsConfirm] = useState(true);
  const [profileInfoModalVisible, setProfileInfoModalVisible] = useState(false);
  const [profileInfoModalMessage, setProfileInfoModalMessage] = useState('');
  const [pendingAfterLocale, setPendingAfterLocale] = useState<'none' | 'birthDate' | 'submit'>('none');
  const localeModalVisibleRef = useRef(false);
  const nameLocaleBlurScheduleRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const newChildNameInputRef = useRef('');
  const nameLocaleNeedsConfirmInputRef = useRef(true);
  newChildNameInputRef.current = newChildName;
  nameLocaleNeedsConfirmInputRef.current = nameLocaleNeedsConfirm;

  useEffect(() => {
    localeModalVisibleRef.current = showNameLocaleModal;
  }, [showNameLocaleModal]);

  useEffect(() => {
    return () => {
      if (nameLocaleBlurScheduleRef.current) clearTimeout(nameLocaleBlurScheduleRef.current);
    };
  }, []);

  const [selectedStoryMain, setSelectedStoryMain] = useState<StoryContentLanguage>(() => getStoryLanguage());
  const [selectedStoryForeign, setSelectedStoryForeign] = useState<StoryContentLanguage>(
    () => getForeignTargetLanguage()
  );
  const [showStoryMainModal, setShowStoryMainModal] = useState(false);
  const [showStoryForeignModal, setShowStoryForeignModal] = useState(false);
  const [showAppLanguageModal, setShowAppLanguageModal] = useState(false);
  const [showImageStyleModal, setShowImageStyleModal] = useState(false);
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [showFantasyModal, setShowFantasyModal] = useState(false);
  const [showPerspectiveModal, setShowPerspectiveModal] = useState(false);
  const [selectedStoryPerspective, setSelectedStoryPerspective] =
    useState<StoryPerspectiveParticipation>('outside');
  const [selectedImageStyle, setSelectedImageStyle] = useState<ImageStyleValue>('3d_toy');
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>('');
  const previewSoundRef = useRef<Audio.Sound | null>(null);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [fantasyLevel, setFantasyLevel] = useState(2);

  // Swap animation (ProfNep ↔ ProfVen)
  const swapAnim = useRef(new Animated.Value(0)).current;
  const swapping = useRef(false);

  const activeProfile = profiles[activeProfileIdx] ?? null;
  const nepIdx = profiles.findIndex((_, idx) => idx !== activeProfileIdx);
  const nepProfile = nepIdx >= 0 ? profiles[nepIdx] : null;

  // Animated translateX for swap slide
  const nepTx = swapAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 110] });
  const venTx = swapAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -110] });

  useEffect(() => {
    if (profiles.length === 0) return;
    if (activeProfileIdx > profiles.length - 1) {
      setActiveProfileIdx(0);
    }
  }, [profiles.length, activeProfileIdx]);

  useEffect(() => {
    AsyncStorage.getItem(IMAGE_STYLE_STORAGE_KEY).then((saved) => {
      const valid = IMAGE_STYLE_OPTIONS.find((o) => o.value === saved);
      if (valid) setSelectedImageStyle(valid.value as ImageStyleValue);
    }).catch(() => {});
    AsyncStorage.getItem(FANTASY_LEVEL_STORAGE_KEY).then((raw) => {
      if (raw == null || raw === '') return;
      const n = parseInt(raw, 10);
      if (Number.isNaN(n)) return;
      // Migrate old 1-5 saves: map to 1-3
      const migrated = n > 3 ? 3 : n < 1 ? 1 : n;
      setFantasyLevel(migrated);
      if (migrated !== n) {
        void AsyncStorage.setItem(FANTASY_LEVEL_STORAGE_KEY, String(migrated));
      }
    }).catch(() => {});
    AsyncStorage.getItem(STORY_PERSPECTIVE_STORAGE_KEY).then((saved) => {
      if (saved === 'inside' || saved === 'outside') {
        setSelectedStoryPerspective(saved);
      } else {
        setSelectedStoryPerspective('outside');
        void AsyncStorage.setItem(STORY_PERSPECTIVE_STORAGE_KEY, 'outside');
      }
    }).catch(() => {});
    (features.grokNarrationVoiceSelectionEnabled
      ? getSelectedXaiVoiceIdForLang(getStoryLanguage())
      : getSelectedVoiceIdForLang(getStoryLanguage())
    ).then(setSelectedVoiceId).catch(() => {});
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      setSelectedStoryMain(getStoryLanguage());
      setSelectedStoryForeign(getForeignTargetLanguage());
      (features.grokNarrationVoiceSelectionEnabled
        ? getSelectedXaiVoiceIdForLang(getStoryLanguage())
        : getSelectedVoiceIdForLang(getStoryLanguage())
      ).then(setSelectedVoiceId).catch(() => {});
      if (__DEV__) void hydrateTokens();
    }, [hydrateTokens])
  );

  const appUiLang: 'tr' | 'en' = i18n.language?.startsWith('tr') ? 'tr' : 'en';

  const handleClose = () => {
    navigation.goBack();
  };

  const stopPreview = useCallback(async () => {
    if (previewSoundRef.current) {
      try {
        await previewSoundRef.current.stopAsync();
        await previewSoundRef.current.unloadAsync();
      } catch { /* already unloaded */ }
      previewSoundRef.current = null;
    }
    setPlayingVoiceId(null);
  }, []);

  const togglePreview = useCallback(
    async (voice: { voiceId: string; previewAsset: number }) => {
      if (playingVoiceId === voice.voiceId) {
        await stopPreview();
        return;
      }
      await stopPreview();
      try {
        await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
        const { sound } = await Audio.Sound.createAsync(voice.previewAsset, { shouldPlay: true });
        previewSoundRef.current = sound;
        setPlayingVoiceId(voice.voiceId);
        sound.setOnPlaybackStatusUpdate((status) => {
          if (status.isLoaded && status.didJustFinish) {
            setPlayingVoiceId(null);
            sound.unloadAsync().catch(() => {});
            if (previewSoundRef.current === sound) previewSoundRef.current = null;
          }
        });
      } catch {
        setPlayingVoiceId(null);
      }
    },
    [playingVoiceId, stopPreview],
  );

  useEffect(() => {
    return () => {
      if (previewSoundRef.current) {
        previewSoundRef.current.unloadAsync().catch(() => {});
        previewSoundRef.current = null;
      }
    };
  }, []);

  const handleProfNep = () => {
    if (!nepProfile || swapping.current) return;
    swapping.current = true;
    Animated.timing(swapAnim, { toValue: 1, duration: 280, useNativeDriver: true }).start(() => {
      setActiveProfileIdx(nepIdx);
      swapAnim.setValue(0);
      swapping.current = false;
    });
  };

  const handlePickProfilePhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t('account.permissionPhotosTitle'), t('account.permissionPhotosBody'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      setNewPhotoUri(result.assets[0].uri);
    }
  };

  const openNameLocaleModal = (pending: 'none' | 'birthDate' | 'submit' = 'none') => {
    if (nameLocaleBlurScheduleRef.current) {
      clearTimeout(nameLocaleBlurScheduleRef.current);
      nameLocaleBlurScheduleRef.current = null;
    }
    setPendingAfterLocale(pending);
    Keyboard.dismiss();
    setShowNameLocaleModal(true);
  };

  const scheduleNameLocaleAfterBlur = useCallback(() => {
    if (nameLocaleBlurScheduleRef.current) clearTimeout(nameLocaleBlurScheduleRef.current);
    nameLocaleBlurScheduleRef.current = setTimeout(() => {
      nameLocaleBlurScheduleRef.current = null;
      if (
        !newChildNameInputRef.current.trim()
        || !nameLocaleNeedsConfirmInputRef.current
        || localeModalVisibleRef.current
      ) {
        return;
      }
      openNameLocaleModal('none');
    }, 120);
  }, []);

  const openBirthDatePickerDirect = () => {
    if (nameLocaleBlurScheduleRef.current) {
      clearTimeout(nameLocaleBlurScheduleRef.current);
      nameLocaleBlurScheduleRef.current = null;
    }
    Keyboard.dismiss();
    // Force remount so picker can always be reopened after prior close/interruptions.
    setShowBirthDatePicker(false);
    requestAnimationFrame(() => {
      birthDatePickerAnim.setValue(0);
      setShowBirthDatePicker(true);
    });
  };

  const applyNameLocale = (locale: NameLocale) => {
    if (nameLocaleBlurScheduleRef.current) {
      clearTimeout(nameLocaleBlurScheduleRef.current);
      nameLocaleBlurScheduleRef.current = null;
    }
    setNewNameLocale(locale);
    setNameLocaleNeedsConfirm(false);
    setShowNameLocaleModal(false);

    const pending = pendingAfterLocale;
    setPendingAfterLocale('none');
    if (pending === 'birthDate') {
      setTimeout(() => openBirthDatePickerDirect(), 120);
      return;
    }
    if (pending === 'submit') {
      setTimeout(() => {
        void handleCreateProfile();
      }, 120);
    }
  };

  const handleBirthDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    // Android emits "dismissed" when user closes picker.
    if (Platform.OS === 'android') {
      closeBirthDatePicker();
    }
    if (event.type === 'set' && selectedDate) {
      setNewBirthDate(selectedDate);
    }
  };

  const openBirthDatePicker = () => {
    if (nameLocaleNeedsConfirm && newChildName.trim()) {
      openNameLocaleModal('birthDate');
      return;
    }
    openBirthDatePickerDirect();
  };

  const closeBirthDatePicker = () => {
    Animated.timing(birthDatePickerAnim, {
      toValue: 0,
      duration: 170,
      useNativeDriver: true,
    }).start(({ finished }) => {
      // Some interrupted animations may report unfinished; still ensure picker closes.
      if (finished) {
        setShowBirthDatePicker(false);
        return;
      }
      setTimeout(() => setShowBirthDatePicker(false), 0);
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

  const handleCreateProfile = async () => {
    if (!newChildName.trim()) return;
    if (nameLocaleNeedsConfirm) {
      openNameLocaleModal('submit');
      return;
    }
    if (newGender == null) {
      setProfileInfoModalMessage(t('profile.missingGenderShort'));
      setProfileInfoModalVisible(true);
      return;
    }
    const created = await createProfile({
      child_name: newChildName.trim(),
      birth_date: newBirthDate ? formatBirthDateValue(newBirthDate) : '2020-01-01',
      gender: newGender,
      photo_uri: newPhotoUri ?? undefined,
      name_locale: newNameLocale,
    });
    if (created) {
      setActiveProfileIdx(profiles.length);
    }
    setNewChildName('');
    setNewBirthDate(null);
    setNewGender(null);
    setNewPhotoUri(null);
    setNewNameLocale(defaultNameLocale);
    setNameLocaleNeedsConfirm(true);
    setShowProfNewModal(false);
    setIsEditProfileMode(false);
  };

  const resetRootToAuth = useCallback(() => {
    let root: any = navigation;
    while (root.getParent?.()) {
      root = root.getParent();
    }
    root.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: 'Auth' }],
      })
    );
  }, [navigation]);

  const handleSignOut = useCallback(() => {
    Alert.alert(t('account.signOutTitle'), t('account.signOutMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('account.signOutConfirm'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await signOut();
              useProfileStore.setState({ profiles: [], loading: false, error: null });
              useStoryStore.setState({
                stories: [],
                currentStory: null,
                total: 0,
                loading: false,
                error: null,
              });
              useTokenStore.setState({ tokenBalance: 2, hydrated: false });
              resetRootToAuth();
            } catch {
              Alert.alert(t('storyReader.errorTitle'), t('auth.socialSignInFailed'));
            }
          })();
        },
      },
    ]);
  }, [resetRootToAuth, signOut, t]);

  const openTerms = useCallback(() => {
    void WebBrowser.openBrowserAsync(environment.legal.termsUrl);
  }, []);

  const openPrivacy = useCallback(() => {
    void WebBrowser.openBrowserAsync(environment.legal.privacyUrl);
  }, []);

  const openContact = useCallback(async () => {
    const version = Constants.expoConfig?.version ?? environment.app.version;
    const subject = encodeURIComponent('Veni Support');
    const body = encodeURIComponent(
      `\n\n---\nApp: Veni ${version}\nPlatform: ${Platform.OS}`
    );
    const url = `mailto:${environment.supportEmail}?subject=${subject}&body=${body}`;
    const isTr = i18n.language?.startsWith('tr');
    const fallbackTitle = isTr ? 'E-posta' : 'Email';
    const fallbackMessage = isTr
      ? `E-posta uygulaması açılamadı. Bize ${environment.supportEmail} adresinden yazabilirsiniz.`
      : `Could not open your mail app. You can reach us at ${environment.supportEmail}.`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        i18n.t('account.contactEmailTitle', { defaultValue: fallbackTitle }),
        i18n.t('account.contactEmailFallback', {
          email: environment.supportEmail,
          defaultValue: fallbackMessage,
        })
      );
    }
  }, []);

  const openRateUs = useCallback(async () => {
    if (Platform.OS === 'web') {
      Alert.alert(
        t('subscription.webUnsupportedTitle'),
        t('subscription.webUnsupportedBody')
      );
      return;
    }

    if (await requestInAppReviewIfAvailable()) {
      return;
    }

    try {
      if (Platform.OS === 'ios' && environment.appStoreId) {
        await Linking.openURL(
          `https://apps.apple.com/app/id${environment.appStoreId}?action=write-review`
        );
        return;
      }

      if (Platform.OS === 'android') {
        const pkg = environment.androidPackage;
        try {
          await Linking.openURL(`market://details?id=${pkg}`);
        } catch {
          await Linking.openURL(
            `https://play.google.com/store/apps/details?id=${pkg}`
          );
        }
        return;
      }
    } catch {
      // fall through to alert
    }

    const isTr = i18n.language?.startsWith('tr');
    Alert.alert(
      i18n.t('account.rateUsUnavailableTitle', {
        defaultValue: isTr ? 'Değerlendirme' : 'Rate us',
      }),
      i18n.t('account.rateUsUnavailableBody', {
        defaultValue: isTr
          ? 'Şu anda mağaza sayfası açılamıyor. Uygulama yayınlandığında buradan değerlendirebilirsiniz.'
          : 'The store page could not be opened. You can rate the app once it is published on the store.',
      })
    );
  }, [t]);

  const handleConfirmDeleteMyData = useCallback(async () => {
    setDeletingMyData(true);
    try {
      await deleteAllMyData();
      await clearLocalUserData();
      useProfileStore.setState({ profiles: [], loading: false, error: null });
      useStoryStore.setState({
        stories: [],
        currentStory: null,
        total: 0,
        loading: false,
        error: null,
      });
      useTokenStore.setState({ tokenBalance: 2, hydrated: false });
      await signOut();
      setShowDeleteDataConfirm(false);
      resetRootToAuth();
    } catch {
      Alert.alert(
        t('storyReader.errorTitle'),
        t('account.deleteMyDataFailed')
      );
    } finally {
      setDeletingMyData(false);
    }
  }, [resetRootToAuth, signOut, t]);

  const handleDevAddTokens = useCallback(async () => {
    await addTokens(50);
    await hydrateTokens();
    Alert.alert(
      t('account.devAddTokensTitle'),
      t('account.devAddTokensBody', { balance: useTokenStore.getState().tokenBalance })
    );
  }, [addTokens, hydrateTokens, t]);

  const handleDevResetTours = useCallback(() => {
    useHomeTourStore.getState().resetForRetry();
    useLibraryTourStore.getState().resetForRetry();
    Alert.alert(t('account.devResetToursTitle'), t('account.devResetToursBody'));
  }, [t]);

  const handleOpenCreateProfileModal = () => {
    setIsEditProfileMode(false);
    setNewChildName('');
    setNewBirthDate(null);
    setNewGender(null);
    setNewPhotoUri(null);
    setNewNameLocale(defaultNameLocale);
    setNameLocaleNeedsConfirm(true);
    setShowProfNewModal(true);
  };

  const handleOpenEditProfileModal = () => {
    setIsEditProfileMode(true);
    if (activeProfile) {
      setNewChildName(activeProfile.child_name ?? '');
      setNewBirthDate(parseBirthDate(activeProfile.birth_date));
      setNewGender(activeProfile.gender ?? null);
      setNewPhotoUri(activeProfile.photo_uri ?? null);
      setNewNameLocale(activeProfile.name_locale ?? defaultNameLocale);
      setNameLocaleNeedsConfirm(false);
    }
    setShowProfVenModal(false);
    setShowProfNewModal(true);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* ── Close button (absolute, top-right) */}
      <TouchableOpacity onPress={handleClose} style={styles.closeBtn} activeOpacity={0.75}>
        <CloseIcon size={20} />
      </TouchableOpacity>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* ── Profile circles ── */}
        <Text style={[styles.sectionLabel, styles.profileSectionLabel]}>{t('account.sectionProfile')}</Text>
        <View style={styles.profileSection}>
          <View style={styles.profileCirclesContainer}>

            {/* ProfNep — absolute left, slides on press */}
            {nepProfile && (
              <Animated.View style={[styles.profileNepWrap, { transform: [{ translateX: nepTx }] }]}>
                <ProfileCircle size={100} bgColor="#FCCDDC" onPress={handleProfNep}>
                  {nepProfile.photo_uri ? (
                    <Image source={{ uri: nepProfile.photo_uri }} style={styles.profileCircleImageLarge} />
                  ) : (
                    <Text style={[styles.profileInitial, styles.profileNameInsideCircle]}>
                      {nepProfile.child_name}
              </Text>
                  )}
                </ProfileCircle>
              </Animated.View>
            )}

            {/* ProfNew — absolute bottom-left of green circle, behind it (zIndex lower) */}
            <View style={styles.profileNewWrap}>
              <ProfileCircle
                size={60}
                bgColor="#FEC067"
                onPress={handleOpenCreateProfileModal}
                shadowX={3}
                shadowY={4}
              >
                <PlusIcon size={20} />
              </ProfileCircle>
            </View>

            {/* ProfVen — only in-flow element so it's always horizontally centered */}
            <Animated.View style={[styles.profileCircleWrap, { transform: [{ translateX: venTx }] }]}>
              <ProfileCircle size={120} bgColor="#83EEA6" onPress={() => setShowProfVenModal(true)}>
                {activeProfile?.photo_uri ? (
                  <Image source={{ uri: activeProfile.photo_uri }} style={styles.profileCircleImageMain} />
                ) : (
                  <View style={{ alignItems: 'center' }}>
                    <Text style={styles.profVenName}>
                      {activeProfile?.child_name ?? '—'}
                </Text>
                    {activeProfile?.age != null && (
                      <Text style={styles.profVenAge}>
                        {t('account.ageShort', { age: activeProfile.age })}
                      </Text>
                    )}
              </View>
                )}
              </ProfileCircle>
            </Animated.View>

            </View>
          </View>

        {/* ── Story language (main + foreign target) ── */}
        <Text style={styles.sectionLabel}>{t('account.storyLanguage')}</Text>
        <NeoCard style={styles.settingsCard}>
          <SettingsRow
            label={t('account.storyLanguageMain')}
            subtitle={t(`account.storyLang.${selectedStoryMain}`)}
            onPress={() => setShowStoryMainModal(true)}
            showDivider
          />
          <SettingsRow
            label={t('account.storyLanguageForeign')}
            subtitle={t(`account.storyLang.${selectedStoryForeign}`)}
            onPress={() => setShowStoryForeignModal(true)}
          />
        </NeoCard>

        {/* ── Settings card: Hikaye Ayarları ── */}
        <Text style={styles.sectionLabel}>{t('account.sectionStorySettings')}</Text>
        <NeoCard style={styles.settingsCard}>
          <SettingsRow
            label={t('account.storyPerspective')}
            subtitle={
              selectedStoryPerspective === 'inside'
                ? t('storyForm.perspective_first')
                : t('storyForm.perspective_third')
            }
            onPress={() => setShowPerspectiveModal(true)}
            showDivider
          />
          <SettingsRow
            label={t('account.imageStyle')}
            subtitle={
              (() => {
                const cur = IMAGE_STYLE_OPTIONS.find((o) => o.value === selectedImageStyle);
                return cur ? t(cur.labelKey) : selectedImageStyle;
              })()
            }
            onPress={() => setShowImageStyleModal(true)}
            showDivider
          />
          <SettingsRow
            label={t('account.changeNarrator')}
            subtitle={
              features.grokNarrationVoiceSelectionEnabled
                ? (() => {
                    const cur = GROK_VOICE_CATALOG[selectedStoryMain].find(
                      (x) => x.xaiVoiceId === selectedVoiceId,
                    );
                    return cur ? t(cur.displayNameKey) : t('account.voiceDefault');
                  })()
                : VOICE_CATALOG[selectedStoryMain].find((v) => v.elevenVoiceId === selectedVoiceId)
                    ?.displayName ?? t('account.voiceDefault')
            }
            onPress={() => setShowVoiceModal(true)}
            showDivider
          />
          <SettingsRow
            label={t('account.fantasyLevel')}
            subtitle={`${fantasyLevel} - ${t(FANTASY_SCALE_KEYS[fantasyLevel - 1])}`}
            onPress={() => setShowFantasyModal(true)}
          />
        </NeoCard>

        {/* ── Settings card 1: Hesap ── */}
        <Text style={styles.sectionLabel}>{t('account.sectionSettings')}</Text>
        <NeoCard style={styles.settingsCard}>
          <SettingsRow
            label={t('account.appLanguage')}
            subtitle={appUiLang === 'tr' ? t('account.languageTurkish') : t('account.languageEnglish')}
            onPress={() => setShowAppLanguageModal(true)}
            showDivider
          />
          <SettingsRow
            label={t('account.termsAndConditions')}
            onPress={openTerms}
            showDivider
          />
          <SettingsRow label={t('account.privacyPolicy')} onPress={openPrivacy} />
        </NeoCard>

        {/* ── Settings card 2: Destek ── */}
        <Text style={styles.sectionLabel}>{t('account.sectionSupport')}</Text>
        <NeoCard style={styles.settingsCard}>
          <SettingsRow label={t('account.contact')} onPress={() => void openContact()} showDivider />
          <SettingsRow label={t('account.rateUs')} onPress={() => void openRateUs()} showDivider />
          <SettingsRow
            label={t('account.deleteMyData')}
            onPress={() => !deletingMyData && setShowDeleteDataConfirm(true)}
            destructive
          />
        </NeoCard>

        {__DEV__ && (
          <>
            <Text style={styles.sectionLabel}>{t('account.sectionDev')}</Text>
            <NeoCard style={styles.settingsCard}>
              <SettingsRow
                label={t('account.devAddTokens')}
                subtitle={t('account.devAddTokensHint')}
                onPress={() => void handleDevAddTokens()}
              />
              <SettingsRow
                label={t('account.devResetTours')}
                subtitle={t('account.devResetToursHint')}
                onPress={handleDevResetTours}
              />
            </NeoCard>
          </>
        )}

        <SignOutButton onPress={handleSignOut} />

      </ScrollView>

      <NeoBrutalConfirmModal
        visible={showDeleteDataConfirm}
        title={t('account.deleteMyDataConfirmTitle')}
        message={t('account.deleteMyDataConfirmBody')}
        cancelLabel={t('common.cancel')}
        confirmLabel={t('account.deleteMyDataConfirmAction')}
        onCancel={() => !deletingMyData && setShowDeleteDataConfirm(false)}
        onConfirm={() => void handleConfirmDeleteMyData()}
        confirmAccessibilityLabel={t('account.deleteMyDataConfirmAction')}
      />

      {/* ══ App language (UI only) ═══════════════════════════════════════════════ */}
      <BottomSheetModal
        visible={showAppLanguageModal}
        onClose={() => setShowAppLanguageModal(false)}
        sheetStyle={styles.modalSheet}
      >
            <TouchableOpacity onPress={() => setShowAppLanguageModal(false)} style={styles.modalCloseBtn}>
              <CloseIcon size={18} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>{t('account.appLanguage')}</Text>
            <View style={styles.modalOptionsCenterWrap}>
            <View style={styles.langRow}>
              <SettingsLangPillButton
                label={t('account.langLabelTr')}
                FlagComp={FlagTR}
                selected={appUiLang === 'tr'}
                onPress={() => {
                  void setAppLanguage('tr');
                  setShowAppLanguageModal(false);
                }}
              />
              <SettingsLangPillButton
                label={t('account.langLabelEn')}
                FlagComp={FlagEN}
                selected={appUiLang === 'en'}
                onPress={() => {
                  void setAppLanguage('en');
                  setShowAppLanguageModal(false);
                }}
              />
            </View>
            </View>
      </BottomSheetModal>

      {/* ══ ProfVen Modal — profile settings ══════════════════════════════════ */}
      <BottomSheetModal
        visible={showProfVenModal}
        onClose={() => setShowProfVenModal(false)}
        sheetStyle={styles.modalSheet}
      >
            <TouchableOpacity onPress={() => setShowProfVenModal(false)} style={styles.modalCloseBtn}>
              <CloseIcon size={18} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>{t('account.profileSettingsTitle')}</Text>

            {activeProfile && (
              <>
                <View style={styles.modalAvatarWrap}>
                  <View style={styles.modalAvatarShadow} />
                  <View style={styles.modalAvatar}>
                    {activeProfile.photo_uri ? (
                      <Image source={{ uri: activeProfile.photo_uri }} style={styles.modalAvatarImage} />
                    ) : (
                      <Text style={styles.modalAvatarText}>
                        {activeProfile.child_name.charAt(0).toUpperCase()}
                  </Text>
                    )}
                </View>
                </View>
                <Text style={styles.modalProfileName}>{activeProfile.child_name}</Text>
                {activeProfile.age != null && (
                  <Text style={styles.modalProfileAge}>
                    {t('account.ageYearsOld', { age: activeProfile.age })}
                  </Text>
                )}
              </>
            )}

            <AnimatedPillLgButton
              title={t('account.profileEdit')}
              onPress={handleOpenEditProfileModal}
              variant="yellow"
              fullWidth
              style={styles.modalCreateOuter}
              textStyle={styles.modalCreateText}
            />
      </BottomSheetModal>

      {/* ══ ProfNew Modal — create profile ════════════════════════════════════ */}
      <BottomSheetModal
        visible={showProfNewModal}
        onClose={() => {
          setShowProfNewModal(false);
          setIsEditProfileMode(false);
        }}
        sheetStyle={styles.modalSheet}
        keyboardAvoiding
        dragFromHandleOnly
        fullscreenOverlay={
          showNameLocaleModal ? (
            <View style={styles.localeFullscreenOverlay} pointerEvents="box-none">
              <Pressable
                style={styles.inlineLocaleBackdrop}
                onPress={() => {
                  setShowNameLocaleModal(false);
                  setPendingAfterLocale('none');
                }}
              />
              <View style={styles.inlineLocaleCard}>
                <TouchableOpacity
                  onPress={() => {
                    setShowNameLocaleModal(false);
                    setPendingAfterLocale('none');
                  }}
                  style={styles.modalCloseBtn}
                >
                  <CloseIcon size={18} />
                </TouchableOpacity>
                <Text style={styles.inlineLocaleTitle}>{t('profile.nameLocaleLabel')}</Text>
                <View style={styles.settingsOptionsGrid}>
                  <SettingsLangPillButton
                    label={t('profile.nameLocaleTr')}
                    FlagComp={FlagTR}
                    selected={newNameLocale === 'tr'}
                    onPress={() => applyNameLocale('tr')}
                  />
                  <SettingsLangPillButton
                    label={t('profile.nameLocaleEn')}
                    FlagComp={FlagEN}
                    selected={newNameLocale === 'en'}
                    onPress={() => applyNameLocale('en')}
                  />
                  <SettingsLangPillButton
                    label={t('profile.nameLocaleDe')}
                    FlagComp={FlagDE}
                    selected={newNameLocale === 'de'}
                    onPress={() => applyNameLocale('de')}
                  />
                  <SettingsLangPillButton
                    label={t('profile.nameLocaleEs')}
                    FlagComp={FlagES}
                    selected={newNameLocale === 'es'}
                    onPress={() => applyNameLocale('es')}
                  />
                </View>
              </View>
            </View>
          ) : undefined
        }
      >
            <ScrollView
              style={styles.newProfileModalScroll}
              contentContainerStyle={styles.newProfileModalScrollContent}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
              showsVerticalScrollIndicator={false}
            >
              <TouchableOpacity
                onPress={() => {
                  setShowProfNewModal(false);
                  setIsEditProfileMode(false);
                }}
                style={styles.modalCloseBtn}
              >
                <CloseIcon size={18} />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>
                {isEditProfileMode ? t('account.modalTitleUpdate') : t('account.modalTitleNew')}
              </Text>

              <View style={styles.newProfilePhotoWrap}>
                <ProfileCircle
                  size={88}
                  bgColor="#FFFF95"
                  onPress={handlePickProfilePhoto}
                  shadowX={3}
                  shadowY={4}
                >
                  {newPhotoUri ? (
                    <Image source={{ uri: newPhotoUri }} style={styles.newProfilePhotoCircleImage} />
                  ) : (
                    <PlusIcon size={26} />
                  )}
                </ProfileCircle>
                <TouchableOpacity onPress={handlePickProfilePhoto} activeOpacity={0.7}>
                  <Text style={styles.newProfilePhotoLabel}>
                    {newPhotoUri ? t('account.changePhoto') : t('account.addPhoto')}
                  </Text>
                </TouchableOpacity>
              </View>

              <SimpleLineInput
                value={newChildName}
                onChangeText={(value) => {
                  setNewChildName(value);
                  if (value.trim()) setNameLocaleNeedsConfirm(true);
                }}
                onBlur={
                  nameLocaleNeedsConfirm && newChildName.trim()
                    ? scheduleNameLocaleAfterBlur
                    : undefined
                }
                placeholder={t('account.childNamePlaceholder')}
              />

              <TouchableOpacity
                activeOpacity={0.75}
                onPress={openBirthDatePicker}
                style={styles.simpleDateField}
              >
                <Text style={[styles.simpleDateText, !newBirthDate && styles.simpleDatePlaceholder]}>
                  {newBirthDate ? formatBirthDateLabel(newBirthDate, i18n.language) : t('account.birthDatePlaceholder')}
                </Text>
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
                    value={newBirthDate ?? new Date(2020, 0, 1)}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    locale={
                      i18n.language?.startsWith('tr')
                        ? 'tr-TR'
                        : i18n.language?.startsWith('de')
                          ? 'de-DE'
                          : i18n.language?.startsWith('es')
                            ? 'es-ES'
                            : 'en-US'
                    }
                    onChange={handleBirthDateChange}
                    maximumDate={new Date()}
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
                  selected={newGender === 'male'}
                  unselectedBg="#FFFF95"
                  onPress={() => setNewGender('male')}
                />
                <GenderPillButton
                  label={t('profile.genderFemale')}
                  selected={newGender === 'female'}
                  unselectedBg="#FCCDDC"
                  onPress={() => setNewGender('female')}
                />
            </View>

              <AnimatedPillLgButton
                title={isEditProfileMode ? t('account.modalTitleUpdate') : t('account.create')}
                onPress={handleCreateProfile}
                variant="yellow"
                loading={profileLoading}
                fullWidth
                style={styles.modalCreateOuter}
                textStyle={styles.modalCreateText}
              />
            </ScrollView>
      </BottomSheetModal>

      {/* ══ Story perspective (inside / outside) ═══════════════════════════════ */}
      <BottomSheetModal
        visible={showPerspectiveModal}
        onClose={() => setShowPerspectiveModal(false)}
        sheetStyle={styles.modalSheet}
      >
            <TouchableOpacity onPress={() => setShowPerspectiveModal(false)} style={styles.modalCloseBtn}>
              <CloseIcon size={18} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>{t('account.storyPerspective')}</Text>
            <View style={styles.modalOptionsCenterWrap}>
            <View style={styles.settingsOptionsGrid}>
              <SettingsOptionButton
                label={t('storyForm.perspective_first')}
                selected={selectedStoryPerspective === 'inside'}
                onPress={() => {
                  setSelectedStoryPerspective('inside');
                  void AsyncStorage.setItem(STORY_PERSPECTIVE_STORAGE_KEY, 'inside');
                  setShowPerspectiveModal(false);
                }}
              />
              <SettingsOptionButton
                label={t('storyForm.perspective_third')}
                selected={selectedStoryPerspective === 'outside'}
                onPress={() => {
                  setSelectedStoryPerspective('outside');
                  void AsyncStorage.setItem(STORY_PERSPECTIVE_STORAGE_KEY, 'outside');
                  setShowPerspectiveModal(false);
                }}
              />
            </View>
            </View>
      </BottomSheetModal>

      {/* ══ Image Style Modal ════════════════════════════════════════════════ */}
      <BottomSheetModal
        visible={showImageStyleModal}
        onClose={() => setShowImageStyleModal(false)}
        sheetStyle={styles.modalSheet}
      >
            <TouchableOpacity onPress={() => setShowImageStyleModal(false)} style={styles.modalCloseBtn}>
              <CloseIcon size={18} />
          </TouchableOpacity>
            <Text style={styles.modalTitle}>{t('account.imageStyleModalTitle')}</Text>
            <View style={styles.modalOptionsCenterWrap}>
            <View style={styles.settingsOptionsGrid}>
              {IMAGE_STYLE_OPTIONS.map((option) => (
                <SettingsOptionButton
                  key={option.value}
                  label={t(option.labelKey)}
                  selected={selectedImageStyle === option.value}
                  onPress={() => {
                    setSelectedImageStyle(option.value);
                    AsyncStorage.setItem(IMAGE_STYLE_STORAGE_KEY, option.value).catch(() => {});
                  }}
                />
              ))}
            </View>
            </View>
      </BottomSheetModal>

      {/* ══ Story main language ═══════════════════════════════════════════════ */}
      <BottomSheetModal
        visible={showStoryMainModal}
        onClose={() => setShowStoryMainModal(false)}
        sheetStyle={styles.modalSheet}
      >
            <TouchableOpacity onPress={() => setShowStoryMainModal(false)} style={styles.modalCloseBtn}>
              <CloseIcon size={18} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>{t('account.storyLangMainModalTitle')}</Text>
            <View style={styles.modalOptionsCenterWrap}>
            <View style={styles.settingsOptionsGrid}>
              {PRIMARY_STORY_LANG_CODES.map((code) => (
                <SettingsOptionButton
                  key={code}
                  FlagComp={STORY_LANG_FLAG[code]}
                  label={t(`account.storyLang.${code}`)}
                  selected={selectedStoryMain === code}
                  onPress={() => {
                    void (async () => {
                      await setStoryMainLanguage(code);
                      setSelectedStoryMain(code);
                      setSelectedStoryForeign(getForeignTargetLanguage());
                      const vid = features.grokNarrationVoiceSelectionEnabled
                        ? await getSelectedXaiVoiceIdForLang(code)
                        : await getSelectedVoiceIdForLang(code);
                      setSelectedVoiceId(vid);
                    })();
                    setShowStoryMainModal(false);
                  }}
                />
              ))}
            </View>
            </View>
      </BottomSheetModal>

      {/* ══ Story foreign language ═════════════════════════════════════════════ */}
      <BottomSheetModal
        visible={showStoryForeignModal}
        onClose={() => setShowStoryForeignModal(false)}
        sheetStyle={styles.modalSheet}
      >
            <TouchableOpacity onPress={() => setShowStoryForeignModal(false)} style={styles.modalCloseBtn}>
              <CloseIcon size={18} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>{t('account.storyLangForeignModalTitle')}</Text>
            <View style={styles.modalOptionsCenterWrap}>
            <View style={styles.settingsOptionsGrid}>
              {STORY_LANG_CODES.filter((c) => c !== selectedStoryMain).map((code) => (
                <SettingsOptionButton
                  key={code}
                  FlagComp={STORY_LANG_FLAG[code]}
                  label={t(`account.storyLang.${code}`)}
                  selected={selectedStoryForeign === code}
                  onPress={() => {
                    void setStoryForeignLanguage(code);
                    setSelectedStoryForeign(code);
                    setShowStoryForeignModal(false);
                  }}
                />
              ))}
            </View>
            </View>
      </BottomSheetModal>

      {/* ══ Voice Modal ═══════════════════════════════════════════════════════ */}
      <BottomSheetModal
        visible={showVoiceModal}
        onClose={() => {
          setShowVoiceModal(false);
          void stopPreview();
        }}
        sheetStyle={styles.modalSheet}
      >
            <TouchableOpacity
              onPress={() => {
                setShowVoiceModal(false);
                void stopPreview();
              }}
              style={styles.modalCloseBtn}
            >
              <CloseIcon size={18} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>{t('account.pickNarratorTitle')}</Text>
            <Text style={styles.voiceModalSubtitle}>
              {t('account.pickNarratorForLang', { lang: t(`account.storyLang.${selectedStoryMain}`) })}
            </Text>
            <View style={styles.modalOptionsCenterWrap}>
            <View style={styles.settingsOptionsGrid}>
              {features.grokNarrationVoiceSelectionEnabled
                ? GROK_VOICE_CATALOG[selectedStoryMain]
                    .slice()
                    .sort((a, b) => a.order - b.order)
                    .map((voice) => (
                      <VoiceOptionButton
                        key={voice.xaiVoiceId}
                        displayName={t(voice.displayNameKey)}
                        gender={voice.gender}
                        selected={selectedVoiceId === voice.xaiVoiceId}
                        playing={playingVoiceId === voice.xaiVoiceId}
                        onPress={() => {
                          setSelectedVoiceId(voice.xaiVoiceId);
                          void AsyncStorage.setItem(
                            grokVoiceStorageKey(selectedStoryMain),
                            voice.xaiVoiceId,
                          );
                          void togglePreview({
                            voiceId: voice.xaiVoiceId,
                            previewAsset: voice.previewAsset,
                          });
                        }}
                      />
                    ))
                : VOICE_CATALOG[selectedStoryMain]
                    .slice()
                    .sort((a, b) => a.order - b.order)
                    .map((voice) => (
                      <VoiceOptionButton
                        key={voice.elevenVoiceId}
                        displayName={voice.displayName}
                        gender={voice.gender}
                        selected={selectedVoiceId === voice.elevenVoiceId}
                        playing={playingVoiceId === voice.elevenVoiceId}
                        onPress={() => {
                          setSelectedVoiceId(voice.elevenVoiceId);
                          void AsyncStorage.setItem(
                            voiceStorageKey(selectedStoryMain),
                            voice.elevenVoiceId,
                          );
                          void togglePreview({
                            voiceId: voice.elevenVoiceId,
                            previewAsset: voice.previewAsset,
                          });
                        }}
                      />
                    ))}
            </View>
            </View>
      </BottomSheetModal>

      {/* ══ Fantasy Level Modal ════════════════════════════════════════════════ */}
      <BottomSheetModal
        visible={showFantasyModal}
        onClose={() => setShowFantasyModal(false)}
        sheetStyle={styles.modalSheet}
      >
            <TouchableOpacity onPress={() => setShowFantasyModal(false)} style={styles.modalCloseBtn}>
              <CloseIcon size={18} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>{t('account.fantasyLevelTitle')}</Text>
            <View style={styles.modalOptionsCenterWrap}>
            <Slider
              style={styles.fantasySlider}
              minimumValue={1}
              maximumValue={3}
              step={1}
              minimumTrackTintColor="#03594D"
              maximumTrackTintColor="rgba(3,89,77,0.25)"
              thumbTintColor="#03594D"
              value={fantasyLevel}
              onValueChange={(value) => {
                const v = Math.round(value);
                setFantasyLevel(v);
                void AsyncStorage.setItem(FANTASY_LEVEL_STORAGE_KEY, String(v));
              }}
            />
            <Text style={styles.fantasyValueText}>{fantasyLevel}</Text>
            <Text style={styles.fantasySubText}>{t(FANTASY_SCALE_KEYS[fantasyLevel - 1])}</Text>
            </View>
      </BottomSheetModal>

      <NeoBrutalMessageModal
        visible={profileInfoModalVisible}
        title={t('profile.missingInfoTitle')}
        message={profileInfoModalMessage}
        onDismiss={() => setProfileInfoModalVisible(false)}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F9FAFB' },

  scroll: { paddingBottom: 12 },

  closeBtn: {
    position: 'absolute',
    top: 40,
    right: 24,
    zIndex: 99,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Profile section
  profileSection: {
    paddingTop: 28,
    paddingBottom: 20,
    alignItems: 'center',
  },
  profileCirclesContainer: {
    width: '100%',
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileNepWrap: {
    position: 'absolute',
    left: 24,
    top: 10,
    alignItems: 'center',
  },
  profileNewWrap: {
    position: 'absolute',
    left: '50%',
    marginLeft: 48,
    bottom: 28,
    zIndex: 0,
    alignItems: 'center',
  },
  profileCircleWrap: {
    alignItems: 'center',
    zIndex: 1,
  },
  profileInitial: {
    fontFamily: 'MontserratAlternates_700Bold',
    color: '#03594D',
  },
  profileNameInsideCircle: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  profileCircleImageLarge: {
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  profileCircleImageMain: {
    width: 116,
    height: 116,
    borderRadius: 58,
  },
  profVenName: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 16,
    color: '#03594D',
  },
  profVenAge: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
    color: '#03594D',
    marginTop: 2,
  },

  // ── Language row
  langRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 28,
    marginTop: 8,
    marginBottom: 30,
  },
  langOuter: {
    paddingLeft: 2,
    paddingBottom: 4,
    width: 120,
  },
  settingsOptionOuter: {
    width: 132,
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
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#03594D',
    /** Sarı yüzün köşelerde border dışına taşmasını önler (özellikle 2 satır / transform sonrası). */
    overflow: 'hidden',
  },
  langLabel: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
    color: '#03594D',
    textAlign: 'center',
    flexShrink: 1,
  },
  optionFlagSlot: {
    width: 28,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Neo card (shared)
  neoCardOuter: {
    paddingLeft: 2,
    paddingBottom: 4,
  },
  neoCardShadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 4,
    bottom: 0,
    borderRadius: 28,
    backgroundColor: '#03594D',
  },
  neoCardFront: {
    borderRadius: 28,
    borderWidth: 1,
    borderColor: '#03594D',
    paddingVertical: 8,
    paddingHorizontal: 20,
    overflow: 'hidden',
  },

  // ── Section label
  sectionLabel: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 20,
    color: '#03594D',
    letterSpacing: 0,
    marginLeft: 32,
    marginBottom: 10,
  },
  profileSectionLabel: {
    marginTop: 78,
  },

  // ── Settings card
  settingsCard: {
    marginHorizontal: 24,
    marginBottom: 22,
  },

  // ── Settings row
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  settingsRowLeft: { flex: 1, marginRight: 12 },
  settingsRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  settingsRowLabel: {
    fontFamily: 'MontserratAlternates_600SemiBold',
    fontSize: 13,
    color: '#03594D',
  },
  settingsRowLabelDestructive: {
    color: colors.error,
  },
  settingsRowSub: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 11,
    color: 'rgba(3,89,77,0.5)',
    marginTop: 2,
  },
  settingsRowSubInline: {
    marginTop: 0,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(3,89,77,0.1)',
  },

  // ── Sign out
  signOutOuter: {
    width: '50%',
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 0,
    paddingLeft: 5,
    paddingBottom: 5,
  },
  signOutShadow: {
    position: 'absolute',
    top: 5,
    left: 0,
    right: 5,
    bottom: 0,
    borderRadius: 40,
    backgroundColor: '#03594D',
  },
  signOutFront: {
    paddingVertical: 14,
    borderRadius: 40,
    backgroundColor: '#FEC067',
    borderWidth: 1,
    borderColor: '#03594D',
    alignItems: 'center',
  },
  signOutText: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 14,
    color: '#03594D',
  },

  // ── Modals shared (backdrop + animasyon: BottomSheetModal)
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    padding: 12,
    paddingHorizontal: 28,
    minHeight: 240,
  },
  modalCloseBtn: {
    alignSelf: 'flex-end',
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  modalTitle: {
    fontFamily: 'MontserratAlternates_900Black',
    fontSize: 22,
    color: '#03594D',
    marginBottom: 22,
  },
  voiceModalSubtitle: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 13,
    color: '#03594D',
    opacity: 0.55,
    marginTop: -18,
    marginBottom: 18,
  },
  settingsOptionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  voiceMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  voiceMetaIcon: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 12,
    opacity: 0.85,
  },
  /** Dil / hikaye / ses / fantezi vb. seçenek blokları — sheet içinde dikey ortalı */
  modalOptionsCenterWrap: {
    minHeight: MODAL_OPTIONS_CENTER_MIN_H,
    justifyContent: 'center',
    width: '100%',
  },
  // ProfVen modal
  modalAvatarWrap: {
    alignSelf: 'center',
    paddingLeft: 5,
    paddingBottom: 5,
    marginBottom: 12,
  },
  modalAvatarShadow: {
    position: 'absolute',
    top: 5,
    left: 0,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#03594D',
  },
  modalAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#83EEA6',
    borderWidth: 1,
    borderColor: '#03594D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalAvatarText: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 30,
    color: '#03594D',
  },
  modalAvatarImage: {
    width: 76,
    height: 76,
    borderRadius: 38,
  },
  modalProfileName: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 18,
    color: '#03594D',
    textAlign: 'center',
  },
  modalProfileAge: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 14,
    color: 'rgba(3,89,77,0.6)',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 24,
  },
  modalActionOuter: {
    paddingLeft: 5,
    paddingBottom: 4,
  },
  modalActionShadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 5,
    bottom: 0,
    borderRadius: 18,
    backgroundColor: '#03594D',
  },
  modalActionFront: {
    paddingVertical: 14,
    borderRadius: 18,
    backgroundColor: '#83EEA6',
    borderWidth: 1,
    borderColor: '#03594D',
    alignItems: 'center',
  },
  modalActionText: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 14,
    color: '#03594D',
  },

  // ProfNew modal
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
  simpleDatePlaceholder: {
    color: 'rgba(3,89,77,0.45)',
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
  fantasySlider: {
    width: '100%',
    height: 40,
    marginTop: 4,
  },
  fantasyValueText: {
    textAlign: 'center',
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 20,
    color: '#03594D',
    marginTop: 4,
  },
  fantasySubText: {
    textAlign: 'center',
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
    color: 'rgba(3,89,77,0.65)',
    marginTop: 4,
  },
  genderButtonRow: {
    flexDirection: 'row',
    gap: 10,
    marginVertical: 8,
    marginBottom: 20,
    justifyContent: 'center',
  },
  genderLangOuter: {
    width: 120,
  },
  modalCreateOuter: {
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
  newProfileModalScroll: {
    maxHeight: Math.round(Dimensions.get('window').height * 0.78),
  },
  newProfileModalScrollContent: {
    paddingBottom: 16,
  },
  localeFullscreenOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
  },
  inlineLocaleBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(3,89,77,0.25)',
  },
  inlineLocaleCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 12,
    paddingHorizontal: 28,
    minHeight: 260,
  },
  inlineLocaleTitle: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 22,
    color: '#03594D',
    marginBottom: 22,
  },
});
