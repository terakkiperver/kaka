import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
  TextInput,
  Dimensions,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import Svg, { Path, Circle } from 'react-native-svg';
import { HomeStackParamList, StoryFormData } from '../../types';
import AnimatedMenuButton from '../../components/ui/AnimatedMenuButton';
import VeniTokenHeaderButton from '../../components/ui/VeniTokenHeaderButton';
import ProgressBar from '../../components/ui/ProgressBar';
import StoryLengthSlider from '../../components/ui/StoryLengthSlider';
import SectionTitleInfo from '../../components/ui/SectionTitleInfo';
import { textInputLocaleProps, textInputStoryContentProps } from '../../utils/textInputLocaleProps';
import { getStoryGenerationTokenCost } from '../../utils/storyTokenCost';
import { getConceptAutocompleteSuggestions, validateConceptWord } from '../../utils/conceptWordValidation';
import LibrarySourceToggle from '../../components/library/LibrarySourceToggle';
import StoryVeniCost from '../../components/ui/StoryVeniCost';
import {
  STORY_FORM_FAB_BOTTOM,
  STORY_FORM_FAB_INNER_GAP,
  STORY_FORM_FAB_SIZE,
} from '../../config/storyFormFabLayout';
import { features } from '../../config/features';
import StoryGenerationConfirmModal from '../../components/ui/StoryGenerationConfirmModal';
import VoiceClonePromptModal from '../../components/ui/VoiceClonePromptModal';
import VoiceClonePickerModal from '../../components/ui/VoiceClonePickerModal';
import { hasStoryReferenceMp3 } from '../../voiceClone/storyReferenceAudio';
import { narrationStretchToggleWidth } from './narrationToggleLayout';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type Nav = StackNavigationProp<HomeStackParamList>;
type RouteType = RouteProp<HomeStackParamList, 'StoryForm'>;

// ─── StepTransition ───────────────────────────────────────────────────────────
// Slide + fade transition between form steps.
// direction: 1 = next (slide from right), -1 = back (slide from left)

function StepTransition({
  children,
  step,
  direction,
}: {
  children: React.ReactNode;
  step: number;
  direction: number;
}) {
  const translateX = useRef(new Animated.Value(direction * SCREEN_WIDTH * 0.3)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Entrance animation
    Animated.parallel([
      Animated.spring(translateX, {
        toValue: 0,
        useNativeDriver: true,
        speed: 20,
        bounciness: 4,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start();

    return () => {
      // Exit animation cleanup
      translateX.setValue(direction * SCREEN_WIDTH * 0.3);
      opacity.setValue(0);
    };
  }, [step, direction, translateX, opacity]);

  return (
    <Animated.View
      style={[
        styles.stepContainer,
        {
          transform: [{ translateX }],
          opacity,
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

// ─── ChevronLeft ─────────────────────────────────────────────────────────────

function ChevronLeft() {
  return (
    <Svg width={40} height={40} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15 18l-6-6 6-6"
        stroke="#03594D"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

// ─── AnimatedPillButton ───────────────────────────────────────────────────────
// Shadow sits at bottom-left (same direction as StoryChoiceScreen circles).
// Container: paddingLeft:2, paddingBottom:4 → front at (2,0), shadow at (0,4).
// On press: front shifts (−2,+4) to align with shadow.

function AnimatedPillButton({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const anim = useRef(new Animated.Value(selected ? 1 : 0)).current;

  // Sticky pressed: when selected, keep the front face sitting on the shadow.
  useEffect(() => {
    Animated.spring(anim, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();
  }, [anim, selected]);

  const onPressIn = () =>
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();

  const onPressOut = () =>
    Animated.spring(anim, {
      toValue: selected ? 1 : 0,
      useNativeDriver: true,
      speed: 22,
      bounciness: 9,
    }).start();

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
      style={styles.pillOuter}
    >
      {/* Shadow layer — fixed at bottom-left */}
      <View style={styles.pillShadow} />

      {/* Front face — springs on press */}
      <Animated.View
        style={[
          styles.pillFront,
          {
            backgroundColor: selected ? '#03594D' : '#FCCDDC',
            transform: [{ translateX }, { translateY }],
          },
        ]}
      >
        <Text style={[styles.pillText, { color: selected ? '#83EEA6' : '#03594D' }]}>
          {label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── NeoTextInput ─────────────────────────────────────────────────────────────
// Neo-brutalist text input matching the SVG design:
// Front: #F9FAFB bg, #03594D border, pill border-radius (~29px).
// Shadow: #03594D, offset −8px left and +5px down (bottom-left direction).

function NeoTextInput({
  value,
  onChangeText,
  placeholder,
  multiline,
}: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  multiline?: boolean;
}) {
  return (
    <View style={styles.neoInputOuter}>
      <View style={styles.neoInputShadow} />
      <TextInput
        style={styles.neoInputFront}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="rgba(3,89,77,0.4)"
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
      />
    </View>
  );
}

// ─── NeoTagInput ──────────────────────────────────────────────────────────────
// Neo-brutalist tag input: same outer shell as NeoTextInput but renders chips
// inside. User types, hits Enter → word becomes a removable pill.

function NeoTagInput({
  tags,
  onTagsChange,
  placeholder,
}: {
  tags: string[];
  onTagsChange: (tags: string[]) => void;
  placeholder: string;
}) {
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<TextInput>(null);

  const MAX_TAGS = 2;

  const addTag = () => {
    const trimmed = inputValue.trim();
    if (trimmed && !tags.includes(trimmed) && tags.length < MAX_TAGS) {
      onTagsChange([...tags, trimmed]);
    }
    setInputValue('');
  };

  const removeTag = (index: number) => {
    onTagsChange(tags.filter((_, i) => i !== index));
  };

  return (
    <View style={styles.neoTagInputOuter}>
      <View style={styles.neoTagInputShadow} />
      <TouchableOpacity
        activeOpacity={1}
        onPress={() => inputRef.current?.focus()}
        style={styles.tagFront}
      >
        <View style={styles.tagChipsRow}>
          {tags.map((tag, i) => (
            <View key={i} style={styles.tagChip}>
              <Text style={styles.tagChipText}>{tag}</Text>
              <TouchableOpacity onPress={() => removeTag(i)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                <Text style={styles.tagChipClose}>×</Text>
              </TouchableOpacity>
            </View>
          ))}
          {tags.length < MAX_TAGS && (
            <TextInput
              ref={inputRef}
              style={styles.tagInlineInput}
              value={inputValue}
              onChangeText={setInputValue}
              placeholder={tags.length === 0 ? placeholder : ''}
              placeholderTextColor="rgba(3,89,77,0.4)"
              onSubmitEditing={addTag}
              blurOnSubmit={false}
              returnKeyType="done"
              {...textInputStoryContentProps()}
            />
          )}
        </View>
      </TouchableOpacity>
    </View>
  );
}

// ─── NeoSingleConceptTagInput ─────────────────────────────────────────────────
// Tek kelime: onay sonrası chip + ×; ikinci kelime yok (giriş alanı gizlenir).
// Kabuk yüksekliği üstteki AnimatedPillButton ile aynı (pillOuter / pillShadow / pillFront).

function NeoSingleConceptTagInput({
  tagLabel,
  draft,
  onDraftChange,
  onSubmit,
  onRemoveTag,
  placeholder,
  removeTagA11yLabel,
  inputRef,
}: {
  tagLabel: string | null;
  draft: string;
  onDraftChange: (text: string) => void;
  onSubmit: () => void;
  onRemoveTag: () => void;
  placeholder: string;
  removeTagA11yLabel: string;
  inputRef: React.RefObject<TextInput | null>;
}) {
  const hasTag = Boolean(tagLabel?.length);

  return (
    <View
      style={[
        styles.conceptTagInputShell,
        styles.conceptTagInputOuterBase,
        hasTag ? styles.conceptTagInputOuterWithTag : styles.conceptTagInputOuterEditing,
      ]}
    >
      <View style={styles.conceptTagInputShadow} />
      <TouchableOpacity
        activeOpacity={1}
        onPress={() => {
          if (!hasTag) inputRef.current?.focus();
        }}
        style={[
          styles.conceptTagFront,
          hasTag && styles.conceptTagFrontHugContent,
          hasTag && styles.conceptTagFrontTagged,
        ]}
      >
        <View style={[styles.tagChipsRow, hasTag && styles.conceptTagChipsRowHug]}>
          {hasTag && tagLabel ? (
            <View style={styles.tagChip}>
              <Text style={styles.tagChipText}>{tagLabel}</Text>
              <TouchableOpacity
                onPress={onRemoveTag}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel={removeTagA11yLabel}
              >
                <Text style={styles.tagChipClose}>×</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TextInput
              ref={inputRef}
              style={[styles.tagInlineInput, styles.conceptTagInlineInput]}
              value={draft}
              onChangeText={onDraftChange}
              placeholder={placeholder}
              placeholderTextColor="rgba(3,89,77,0.4)"
              onSubmitEditing={onSubmit}
              blurOnSubmit={false}
              returnKeyType="done"
              autoCapitalize="sentences"
              {...textInputStoryContentProps()}
            />
          )}
        </View>
      </TouchableOpacity>
    </View>
  );
}

// ─── AnimatedFAB ──────────────────────────────────────────────────────────────
// Neo-brutalist circle FAB with right-arrow icon.
// Shadow cx=40,cy=45 / front cx=44,cy=40 → front is +4 right, −5 up from shadow.

function AnimatedFAB({ onPress }: { onPress: () => void }) {
  const anim = useRef(new Animated.Value(0)).current;

  const onPressIn = () =>
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();

  const onPressOut = () =>
    Animated.spring(anim, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 9 }).start();

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 5] });

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
      style={styles.fab}
    >
      {/* Shadow circle */}
      <Svg width={84} height={85} viewBox="0 0 84 85" fill="none" style={StyleSheet.absoluteFill}>
        <Circle cx={40} cy={45} r={40} fill="#03594D" />
      </Svg>

      {/* Front circle + arrow — animated */}
      <Animated.View
        style={[StyleSheet.absoluteFill, { transform: [{ translateX }, { translateY }] }]}
      >
        <Svg width={84} height={85} viewBox="0 0 84 85" fill="none">
          <Circle cx={44} cy={40} r={39.5} fill="#83EEA6" stroke="#03594D" />
          <Path
            d="M43.125 49.125C42.8958 48.8958 42.7758 48.6042 42.765 48.25C42.755 47.8958 42.8646 47.6042 43.0937 47.375L49.2187 41.25H35.25C34.8958 41.25 34.5988 41.13 34.3588 40.89C34.1196 40.6508 34 40.3542 34 40C34 39.6458 34.1196 39.3487 34.3588 39.1087C34.5988 38.8696 34.8958 38.75 35.25 38.75H49.2187L43.0937 32.625C42.8646 32.3958 42.755 32.1042 42.765 31.75C42.7758 31.3958 42.8958 31.1042 43.125 30.875C43.3542 30.6458 43.6458 30.5312 44 30.5312C44.3542 30.5312 44.6458 30.6458 44.875 30.875L53.125 39.125C53.25 39.2292 53.3387 39.3592 53.3912 39.515C53.4429 39.6717 53.4688 39.8333 53.4688 40C53.4688 40.1667 53.4429 40.3229 53.3912 40.4688C53.3387 40.6146 53.25 40.75 53.125 40.875L44.875 49.125C44.6458 49.3542 44.3542 49.4688 44 49.4688C43.6458 49.4688 43.3542 49.3542 43.125 49.125Z"
            fill="#136C58"
          />
        </Svg>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── AnimatedBackFAB ──────────────────────────────────────────────────────────
// Neo-brutalist circle back button with left-chevron icon.
// Symmetric to FAB, positioned bottom-left with orange (#FEC067) background.

function AnimatedBackFAB({ onPress }: { onPress: () => void }) {
  const anim = useRef(new Animated.Value(0)).current;

  const onPressIn = () =>
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();

  const onPressOut = () =>
    Animated.spring(anim, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 9 }).start();

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 5] });

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
      style={styles.backFab}
    >
      {/* Shadow circle */}
      <Svg width={84} height={85} viewBox="0 0 84 85" fill="none" style={StyleSheet.absoluteFill}>
        <Circle cx={40} cy={45} r={40} fill="#03594D" />
      </Svg>

      {/* Front circle + left arrow — animated */}
      <Animated.View
        style={[StyleSheet.absoluteFill, { transform: [{ translateX }, { translateY }] }]}
      >
        <Svg width={84} height={85} viewBox="0 0 84 85" fill="none">
          <Circle cx={44} cy={40} r={39.5} fill="#FEC067" stroke="#03594D" />
          <Path
            d="M44.875 49.125C45.1042 48.8958 45.2242 48.6042 45.235 48.25C45.245 47.8958 45.1354 47.6042 44.9063 47.375L38.7813 41.25H52.75C53.1042 41.25 53.4012 41.13 53.6412 40.89C53.8804 40.6508 54 40.3542 54 40C54 39.6458 53.8804 39.3487 53.6412 39.1087C53.4012 38.8696 53.1042 38.75 52.75 38.75H38.7813L44.9063 32.625C45.1354 32.3958 45.245 32.1042 45.235 31.75C45.2242 31.3958 45.1042 31.1042 44.875 30.875C44.6458 30.6458 44.3542 30.5312 44 30.5312C43.6458 30.5312 43.3542 30.6458 43.125 30.875L34.875 39.125C34.75 39.2292 34.6613 39.3592 34.6088 39.515C34.5571 39.6717 34.5312 39.8333 34.5312 40C34.5312 40.1667 34.5571 40.3229 34.6088 40.4688C34.6613 40.6146 34.75 40.75 34.875 40.875L43.125 49.125C43.3542 49.3542 43.6458 49.4688 44 49.4688C44.3542 49.4688 44.6458 49.3542 44.875 49.125Z"
            fill="#03594D"
          />
        </Svg>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Screen ──────────────────────────────────────────────────────────────────

export default function StoryFormScreen() {
  const { t, i18n } = useTranslation();
  // Recompute when language or resources are ready — [t] alone can leave labels stuck as raw keys.
  const purposeOptionsDeps = [t, i18n.resolvedLanguage] as const;
  const PURPOSE_OPTIONS = useMemo(
    () => [
      { value: 'Supporting Bedtime Transition', label: t('storyForm.purpose_bedtime') },
      { value: 'Emotional Growth', label: t('storyForm.purpose_emotional') },
      { value: 'Teaching English', label: t('storyForm.purpose_foreign_lang') },
      { value: 'Moral Values', label: t('storyForm.purpose_moral') },
    ],
    purposeOptionsDeps
  );
  const CONCEPT_OPTIONS = useMemo(
    () => [
      { value: 'Love', label: t('storyForm.concept_love') },
      { value: 'Sharing', label: t('storyForm.concept_sharing') },
      { value: 'Kindness', label: t('storyForm.concept_kindness') },
      { value: 'Patience', label: t('storyForm.concept_patience') },
      { value: 'Courage', label: t('storyForm.concept_courage') },
      { value: 'Honesty', label: t('storyForm.concept_honesty') },
      { value: 'Friendship', label: t('storyForm.concept_friendship') },
      { value: 'Responsibility', label: t('storyForm.concept_responsibility') },
    ],
    purposeOptionsDeps
  );
  const FOREIGN_WORDS_OPTIONS = useMemo(
    () => [
      { value: 'none', label: t('storyForm.fw_none') },
      { value: 'few', label: t('storyForm.fw_few') },
      { value: 'some', label: t('storyForm.fw_some') },
      { value: 'phrases', label: t('storyForm.fw_phrases') },
    ],
    purposeOptionsDeps
  );
  const SETTING_OPTIONS = useMemo(
    () =>
      [
        { value: 'nature' as const, label: t('storyForm.setting_nature') },
        { value: 'home' as const, label: t('storyForm.setting_home') },
        { value: 'fantasy' as const, label: t('storyForm.setting_fantasy') },
        { value: 'city' as const, label: t('storyForm.setting_city') },
      ] as const,
    purposeOptionsDeps
  );
  const INCLUDE_NAME_OPTIONS = useMemo(
    () => [
      { value: 'yes', label: t('storyForm.include_yes') },
      { value: 'no', label: t('storyForm.include_no') },
    ],
    purposeOptionsDeps
  );

  const presetConceptValueSet = useMemo(
    () => new Set(CONCEPT_OPTIONS.map((o) => o.value)),
    [CONCEPT_OPTIONS],
  );

  const navigation = useNavigation<Nav>();
  const rootNav = useNavigation<any>();
  const { params } = useRoute<RouteType>();

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1); // 1 = next (slide from right), -1 = back (from left)

  // Step 1 — single concept: one preset pill OR one custom word (Enter)
  const [mainPurpose, setMainPurpose] = useState('');
  const [conceptChoice, setConceptChoice] = useState<string | null>(null);
  const [customConceptDraft, setCustomConceptDraft] = useState('');
  const customConceptInputRef = useRef<TextInput>(null);

  // Step 2
  const [length, setLength] = useState<StoryFormData['length']>('short');
  const [foreignWords, setForeignWords] = useState<StoryFormData['foreign_words']>('none');
  const [storySetting, setStorySetting] = useState<StoryFormData['story_setting'] | undefined>(
    undefined,
  );

  // Step 3 — perspective comes from Account → story settings (default outside)
  const [includeChildName, setIncludeChildName] = useState<StoryFormData['include_child_name'] | null>(
    null,
  );
  const [includeNarration, setIncludeNarration] = useState(true);
  const [quality, setQuality] = useState<'low' | 'high'>('low');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [showVeniConfirm, setShowVeniConfirm] = useState(false);
  const [showVoiceClonePrompt, setShowVoiceClonePrompt] = useState(false);
  const [showVoiceClonePicker, setShowVoiceClonePicker] = useState(false);
  /** Grok yolu: varsayılan uygulama sesi vs referans MP3 ile “Sesim”. */
  const [narrationVoiceSource, setNarrationVoiceSource] = useState<'default' | 'clone'>('default');
  const [customConceptError, setCustomConceptError] = useState<string | null>(null);
  /** Kullanıcının yazdığı metin (chip’te); preset pill ile karışmasın diye ayrı tutulur. */
  const [customConceptTagLabel, setCustomConceptTagLabel] = useState<string | null>(null);

  useEffect(() => {
    if (!includeNarration) setNarrationVoiceSource('default');
  }, [includeNarration]);

  const conceptAutocompleteItems = useMemo(
    () =>
      customConceptTagLabel || !customConceptDraft.trim()
        ? []
        : getConceptAutocompleteSuggestions(
            customConceptDraft,
            8,
            i18n.resolvedLanguage ?? i18n.language,
          ),
    [customConceptDraft, customConceptTagLabel, i18n.resolvedLanguage, i18n.language],
  );

  const effectiveQuality = features.premiumStoryQualityEnabled ? quality : 'low';
  const useCloneForCost =
    features.grokNarrationVoiceSelectionEnabled &&
    includeNarration &&
    narrationVoiceSource === 'clone';
  const tokenCostThisStory = useMemo(
    () =>
      getStoryGenerationTokenCost(
        length,
        includeNarration,
        effectiveQuality,
        useCloneForCost,
      ),
    [length, includeNarration, effectiveQuality, useCloneForCost],
  );

  const { width: winW } = useWindowDimensions();
  const narrationToggleWidth = useMemo(
    () => narrationStretchToggleWidth(winW),
    [winW],
  );

  const goToStep = useCallback((newStep: number) => {
    setDirection(newStep > step ? 1 : -1);
    setStep(newStep);
  }, [step]);

  const handleBack = () => {
    if (step > 0) {
      goToStep(step - 1);
    } else {
      navigation.goBack();
    }
  };

  const handleTopBack = () => {
    navigation.pop();
  };

  const navigateToGenerating = useCallback(() => {
    navigation.navigate('StoryGenerating', {
      profileId: params.profileId,
      formData: {
        profile_id: params.profileId,
        main_purpose: mainPurpose,
        concept_value: conceptChoice || undefined,
        foreign_words: foreignWords,
        special_words: [],
        favorites: favorites,
        include_child_name: includeChildName!,
        length,
        include_narration: includeNarration,
        story_setting: storySetting,
        quality: effectiveQuality,
        use_cloned_narration_voice:
          features.grokNarrationVoiceSelectionEnabled &&
          includeNarration &&
          narrationVoiceSource === 'clone',
      },
    });
  }, [
    navigation,
    params.profileId,
    mainPurpose,
    conceptChoice,
    foreignWords,
    favorites,
    includeChildName,
    length,
    includeNarration,
    storySetting,
    effectiveQuality,
    narrationVoiceSource,
  ]);

  const validateAndCommitCustomConcept = useCallback((): boolean => {
    const raw = customConceptDraft.trim();
    if (!raw) {
      setCustomConceptError(null);
      if (customConceptTagLabel) {
        return true;
      }
      if (conceptChoice != null && presetConceptValueSet.has(conceptChoice)) {
        return true;
      }
      setConceptChoice(null);
      return true;
    }
    const result = validateConceptWord(raw);
    if (!result.valid) {
      setCustomConceptError(t(result.messageKey));
      return false;
    }
    setCustomConceptError(null);
    if (result.canonicalForApi) {
      setConceptChoice(result.canonicalForApi);
      setCustomConceptDraft('');
      setCustomConceptTagLabel(raw);
    } else {
      setConceptChoice(null);
      setCustomConceptTagLabel(null);
    }
    return true;
  }, [customConceptDraft, conceptChoice, customConceptTagLabel, presetConceptValueSet, t]);

  const removeCustomConceptTag = useCallback(() => {
    setCustomConceptTagLabel(null);
    setConceptChoice(null);
    setCustomConceptError(null);
    setCustomConceptDraft('');
  }, []);

  const pickConceptSuggestion = useCallback((label: string, canonical: string) => {
    setCustomConceptDraft('');
    setCustomConceptError(null);
    setConceptChoice(canonical);
    setCustomConceptTagLabel(label);
  }, []);

  const handleNext = () => {
    void (async () => {
      if (step === 0 && !mainPurpose) return;
      if (step === 0 && customConceptDraft.trim()) {
        if (!validateAndCommitCustomConcept()) return;
      }
      if (step < 2) {
        goToStep(step + 1);
        return;
      }
      if (includeChildName === null) return;
      if (
        features.grokNarrationVoiceSelectionEnabled &&
        includeNarration &&
        narrationVoiceSource === 'clone'
      ) {
        const ok = await hasStoryReferenceMp3();
        if (!ok) {
          setShowVoiceClonePrompt(true);
          return;
        }
      }
      setShowVeniConfirm(true);
    })();
  };

  const handleConfirmGenerate = () => {
    setShowVeniConfirm(false);
    navigateToGenerating();
  };

  const selectConceptPreset = (value: string) => {
    setConceptChoice(value);
    setCustomConceptDraft('');
    setCustomConceptTagLabel(null);
    setCustomConceptError(null);
  };

  const commitCustomConceptWord = () => {
    validateAndCommitCustomConcept();
  };

  const onCustomConceptChange = (text: string) => {
    if (customConceptTagLabel) return;
    setCustomConceptError(null);
    setCustomConceptDraft(text);
    if (!text.trim()) {
      if (!presetConceptValueSet.has(conceptChoice ?? '')) {
        setConceptChoice(null);
      }
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header buttons — same absolute positioning as HomeScreen / StoryChoiceScreen */}
      <TouchableOpacity onPress={handleTopBack} activeOpacity={0.8} style={styles.backBtn}>
        <ChevronLeft />
      </TouchableOpacity>
      <AnimatedMenuButton
        onPress={() => rootNav.navigate('AccountTab')}
        style={styles.menuBtn}
      />

      <VeniTokenHeaderButton />

      {/* Progress bar — Figma 785:430 */}
      <View style={styles.progressRow}>
        <ProgressBar progress={(step + 1) / 3} animated trackColor="#FFFF95" style={styles.progressBar} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Title block */}
          <View style={styles.titleBlock}>
            <Text style={styles.title}>{t('storyForm.title')}</Text>
          </View>

          {/* ── Step 1 ─────────────────────────────────────────── */}
          {step === 0 && (
            <StepTransition step={step} direction={direction}>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{t('storyForm.purposeQuestion')}</Text>
                <View style={styles.pillsWrap}>
                  {PURPOSE_OPTIONS.map(opt => (
                    <AnimatedPillButton
                      key={opt.value}
                      label={opt.label}
                      selected={mainPurpose === opt.value}
                      onPress={() => setMainPurpose(opt.value)}
                    />
                  ))}
                </View>
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t('storyForm.teachQuestion')}{' '}
                  <Text style={styles.sectionSub}>{t('storyForm.optional')}</Text>
                </Text>
                <View style={styles.pillsWrap}>
                  {CONCEPT_OPTIONS.map(opt => (
                    <AnimatedPillButton
                      key={opt.value}
                      label={opt.label}
                      selected={conceptChoice === opt.value && !customConceptTagLabel}
                      onPress={() => selectConceptPreset(opt.value)}
                    />
                  ))}
                </View>
                <NeoSingleConceptTagInput
                  tagLabel={customConceptTagLabel}
                  draft={customConceptDraft}
                  onDraftChange={onCustomConceptChange}
                  onSubmit={commitCustomConceptWord}
                  onRemoveTag={removeCustomConceptTag}
                  placeholder={t('storyForm.customConceptPlaceholder')}
                  removeTagA11yLabel={t('storyForm.removeConceptTagA11y')}
                  inputRef={customConceptInputRef}
                />
                {conceptAutocompleteItems.length > 0 ? (
                  <View style={styles.conceptSuggestBox}>
                    {conceptAutocompleteItems.map((item) => (
                      <TouchableOpacity
                        key={`${item.canonical}-${item.label}`}
                        activeOpacity={0.75}
                        style={styles.conceptSuggestRow}
                        onPress={() => pickConceptSuggestion(item.label, item.canonical)}
                      >
                        <Text style={styles.conceptSuggestText} numberOfLines={2}>
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}
                {customConceptError ? (
                  <Text style={styles.customConceptError} accessibilityLiveRegion="polite">
                    {customConceptError}
                  </Text>
                ) : null}
              </View>
            </StepTransition>
          )}

          {/* ── Step 2 ─────────────────────────────────────────── */}
          {step === 1 && (
            <StepTransition step={step} direction={direction}>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t('storyForm.settingQuestion')}{' '}
                  <Text style={styles.sectionSub}>{t('storyForm.optionalLower')}</Text>
                </Text>
                <View style={styles.pillsWrap}>
                  {SETTING_OPTIONS.map((opt) => (
                    <AnimatedPillButton
                      key={opt.value}
                      label={opt.label}
                      selected={storySetting === opt.value}
                      onPress={() =>
                        setStorySetting((prev) =>
                          prev === opt.value ? undefined : opt.value,
                        )
                      }
                    />
                  ))}
                </View>
              </View>

              <View style={styles.section}>
                <SectionTitleInfo
                  title={t('storyForm.foreignWordsQuestion')}
                  text={t('storyForm.foreignWordsHint')}
                />
                <View style={styles.pillsWrap}>
                  {FOREIGN_WORDS_OPTIONS.map(opt => (
                    <AnimatedPillButton
                      key={opt.value}
                      label={opt.label}
                      selected={foreignWords === opt.value}
                      onPress={() =>
                        setForeignWords(opt.value as StoryFormData['foreign_words'])
                      }
                    />
                  ))}
                </View>
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t('storyForm.favoritesTitle')}{' '}
                  <Text style={styles.sectionSub}>{t('storyForm.optionalLower')}</Text>
                </Text>
                <NeoTagInput
              tags={favorites}
                  onTagsChange={setFavorites}
                  placeholder={t('storyForm.tagPlaceholder')}
                />
              </View>
            </StepTransition>
          )}

          {/* ── Step 3 ─────────────────────────────────────────── */}
          {step === 2 && (
            <StepTransition step={step} direction={direction}>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t('storyForm.childNameQuestion')}
                </Text>
                <View style={styles.pillsWrap}>
                  {INCLUDE_NAME_OPTIONS.map(opt => (
                    <AnimatedPillButton
                      key={opt.value}
                      label={opt.label}
                      selected={includeChildName === opt.value}
                      onPress={() =>
                        setIncludeChildName(
                          opt.value as StoryFormData['include_child_name'],
                        )
                      }
                    />
                  ))}
                </View>
              </View>

              <View style={styles.section}>
                <SectionTitleInfo
                  title={t('storyForm.lengthQuestion')}
                  items={[
                    { label: t('storyForm.len_short'), value: t('storyForm.lengthInfoShortValue') },
                    { label: t('storyForm.len_medium'), value: t('storyForm.lengthInfoMediumValue') },
                    { label: t('storyForm.len_long'), value: t('storyForm.lengthInfoLongValue') },
                  ]}
                  infoAccessibilityLabel={t('storyForm.lengthHint')}
                />
                <View style={styles.lengthSliderWrap}>
                  <StoryLengthSlider
                    value={length as 'short' | 'medium' | 'long'}
                    onChange={(v) => setLength(v as StoryFormData['length'])}
                    labels={{
                      short: t('storyForm.len_short'),
                      medium: t('storyForm.len_medium'),
                      long: t('storyForm.len_long'),
                    }}
                  />
                </View>
              </View>

              <View style={styles.section}>
                <SectionTitleInfo
                  title={t('storyForm.narrationToggle')}
                  text={t('storyForm.narrationToggleHint')}
                  infoAccessibilityLabel={t('storyForm.narrationToggleHint')}
                />
                <View style={styles.narrationVoiceStack}>
                  <View style={[styles.narrationToggleWrap, { width: narrationToggleWidth }]}>
                    <LibrarySourceToggle
                      layout="inline"
                      stretch
                      value={includeNarration ? 'ready' : 'created'}
                      onChange={(v) => setIncludeNarration(v === 'ready')}
                      onLabel={t('storyForm.narrationPillYes')}
                      offLabel={t('storyForm.narrationPillNo')}
                    />
                  </View>
                  {features.grokNarrationVoiceSelectionEnabled ? (
                    <View
                      style={[
                        styles.pillsWrap,
                        styles.voiceClonePillRow,
                        !includeNarration && styles.voiceClonePillRowDisabled,
                      ]}
                      pointerEvents={includeNarration ? 'auto' : 'none'}
                    >
                      <AnimatedPillButton
                        label={t('storyForm.voiceCloneChip')}
                        selected={includeNarration && narrationVoiceSource === 'clone'}
                        onPress={() => {
                          if (!includeNarration) return;
                          if (narrationVoiceSource === 'clone') {
                            setNarrationVoiceSource('default');
                            return;
                          }
                          setShowVoiceClonePicker(true);
                        }}
                      />
                    </View>
                  ) : null}
                </View>
              </View>

              {features.premiumStoryQualityEnabled ? (
                <View style={styles.section}>
                  <SectionTitleInfo
                    title={t('storyForm.qualitySectionTitle')}
                    dialogMaxWidthRatio={0.66}
                    text={`${t('storyForm.qualityHigh')} ile ${String(t('storyForm.qualityInfoPremium')).replace(
                      /^./,
                      (ch) => ch.toLocaleLowerCase('tr-TR'),
                    )}`}
                    infoAccessibilityLabel={t('storyForm.qualitySectionTitle')}
                  />
                  <View style={styles.qualityToggleWrap}>
                    <LibrarySourceToggle
                      layout="inline"
                      stretch
                      trackTone="veni"
                      value={quality === 'high' ? 'ready' : 'created'}
                      onChange={(v) => setQuality(v === 'ready' ? 'high' : 'low')}
                      onLabel={t('storyForm.qualityHigh')}
                      offLabel={t('storyForm.qualityLow')}
                    />
                  </View>
                </View>
              ) : null}
            </StepTransition>
          )}

          {/* Bottom breathing room: last step — Veni maliyeti FAB üstü */}
          <View style={{ height: step === 2 ? 140 : 120 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Seslendirme — üstte; Veni maliyeti FAB’lar arası ortada (step 3) */}
      {step === 2 && (
        <View style={styles.fabCenterCost} pointerEvents="none">
          <StoryVeniCost amount={tokenCostThisStory} />
        </View>
      )}

      {/* Back FAB — visible on steps 2 and 3 */}
      {step > 0 && <AnimatedBackFAB onPress={handleBack} />}

      {/* Forward FAB */}
      <AnimatedFAB onPress={handleNext} />

      <StoryGenerationConfirmModal
        visible={showVeniConfirm}
        veniAmount={tokenCostThisStory}
        onCancel={() => setShowVeniConfirm(false)}
        onContinue={handleConfirmGenerate}
      />
      <VoiceClonePromptModal
        visible={showVoiceClonePrompt}
        onCancel={() => setShowVoiceClonePrompt(false)}
        onGoToVoiceClone={() => {
          setShowVoiceClonePrompt(false);
          rootNav.navigate('VoiceClone');
        }}
      />
      <VoiceClonePickerModal
        visible={showVoiceClonePicker}
        onDismiss={() => setShowVoiceClonePicker(false)}
        onPickConfirmed={() => setNarrationVoiceSource('clone')}
        onGoToVoiceClone={() => {
          setShowVoiceClonePicker(false);
          rootNav.navigate('VoiceClone');
        }}
      />
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#FDF998',
  },

  // ── Step transition container
  stepContainer: {
    width: '100%',
  },

  // ── Header buttons (same absolute positions as HomeScreen)
  backBtn: {
    position: 'absolute',
    left: 24,
    top: 87,
    opacity: 0.8,
    zIndex: 10,
  },
  menuBtn: {
    position: 'absolute',
    right: 24,
    top: 80,
    zIndex: 10,
  },

  // ── Progress bar (Figma 785:430)
  progressRow: {
    paddingHorizontal: 24,
    paddingTop: 100,
    paddingBottom: 20,
  },
  progressBar: {
    width: '100%',
  },

  // ── Scroll content
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 32,
  },

  // ── Title block
  titleBlock: {
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 32,
    paddingHorizontal: 16,
  },
  title: {
    fontFamily: 'MontserratAlternates_900Black',
    fontSize: 24,
    color: '#03594D',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: -0.5,
    lineHeight: 30,
  },
  // ── Section
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 20,
    color: '#03594D',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 28,
  },
  sectionSub: {
    fontSize: 17,
    opacity: 0.9,
  },
  /** Tek kelime concept — dış ölçü AnimatedPillButton ile aynı (pillOuter / pillShadow / pillFront) */
  conceptTagInputShell: {
    paddingLeft: 2,
    paddingBottom: 4,
  },
  conceptTagInputShadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 2,
    bottom: 0,
    backgroundColor: '#03594D',
    borderRadius: 999,
  },
  conceptTagFront: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#03594D',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 12,
    overflow: 'hidden',
  },
  conceptTagInputOuterBase: {
    marginTop: 16,
    alignSelf: 'center',
  },
  /** Boş / yazarken: sabit genişlik (placeholder görünürken) */
  conceptTagInputOuterEditing: {
    width: 150,
  },
  /** Chip gösterilirken: gölge + ön yüz, chip + padding kadar genişlik/yükseklik */
  conceptTagInputOuterWithTag: {
    alignItems: 'flex-start',
    maxWidth: SCREEN_WIDTH - 48,
  },
  conceptTagFrontHugContent: {
    alignSelf: 'flex-start',
  },
  /** Kelime onaylandıktan sonra dış halka padding’i daralır */
  conceptTagFrontTagged: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  conceptTagChipsRowHug: {
    flexWrap: 'nowrap',
    flexShrink: 0,
  },
  conceptTagInlineInput: {
    flex: 1,
    minWidth: 72,
    fontSize: 13,
  },
  conceptSuggestBox: {
    marginTop: 8,
    marginHorizontal: 0,
    maxHeight: 220,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#03594D',
    backgroundColor: '#F9FAFB',
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#03594D',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.12,
        shadowRadius: 4,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  conceptSuggestRow: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(3,89,77,0.2)',
  },
  conceptSuggestText: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 14,
    lineHeight: 20,
    color: '#03594D',
  },
  customConceptError: {
    marginTop: 8,
    paddingHorizontal: 12,
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 13,
    lineHeight: 18,
    color: '#C2410C',
    textAlign: 'center',
  },

  // ── Neo-brutalist pill button
  // Container holds both shadow (absolute, bottom-left) and front (normal flow).
  // Shadow: (left:0, top:4, right:2, bottom:0) — same size as front, offset (−2,+4).
  // Front: starts at paddingLeft:2, paddingTop:0 — sits upper-right of shadow.
  pillOuter: {
    paddingLeft: 2,
    paddingBottom: 4,
  },
  pillShadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 2,
    bottom: 0,
    backgroundColor: '#03594D',
    borderRadius: 999,
  },
  pillFront: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#03594D',
    overflow: 'hidden',
  },
  pillText: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 14,
    textAlign: 'center',
    flexShrink: 1,
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    rowGap: 14,
    columnGap: 16,
  },
  /** Story length slider — aynı yatay şerit (başlık genişliğiyle birebir) */
  lengthSliderWrap: {
    width: '100%',
    marginTop: 4,
  },
  narrationVoiceStack: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 12,
    width: '100%',
    marginTop: 8,
  },
  voiceClonePillRow: {
    width: '100%',
    justifyContent: 'flex-start',
  },
  voiceClonePillRowDisabled: {
    opacity: 0.42,
  },
  narrationToggleWrap: {
    flexShrink: 0,
  },
  qualityToggleWrap: {
    marginTop: 8,
    width: '66%',
  },

  /** Veni sayı + ikon — ileri/geri FAB dairelerinin ortasında, aynı dikey bant */
  fabCenterCost: {
    position: 'absolute',
    bottom: STORY_FORM_FAB_BOTTOM,
    left: STORY_FORM_FAB_INNER_GAP,
    right: STORY_FORM_FAB_INNER_GAP,
    height: STORY_FORM_FAB_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 21,
  },
  // ── Neo-brutalist text input
  // Container: paddingLeft:8, paddingBottom:5 → front at (8,0), shadow at (0,5).
  // Shadow offset matches SVG: −8px left, +5px down (bottom-left, same direction as pills).
  neoInputOuter: {
    paddingLeft: 8,
    paddingBottom: 5,
  },
  neoInputShadow: {
    position: 'absolute',
    top: 5,
    left: 0,
    right: 8,
    bottom: 0,
    backgroundColor: '#03594D',
    borderRadius: 29,
  },
  /** Tag satırları (sevdiği hayvanlar vb.): soldaki yeşil gölge şeridini daraltır */
  neoTagInputOuter: {
    paddingLeft: 6,
    paddingBottom: 5,
  },
  neoTagInputShadow: {
    position: 'absolute',
    top: 5,
    left: 3,
    right: 8,
    bottom: 0,
    backgroundColor: '#03594D',
    borderRadius: 29,
  },
  neoInputFront: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#03594D',
    borderRadius: 29,
    paddingHorizontal: 20,
    paddingVertical: 14,
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 14,
    color: '#03594D',
    minHeight: 58,
  },

  // ── Tag input (wraps tags + inline TextInput inside neo-brutalist shell)
  tagFront: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#03594D',
    borderRadius: 29,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 58,
  },
  tagChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#83EEA6',
    borderWidth: 1,
    borderColor: '#03594D',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    gap: 6,
  },
  tagChipText: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
    color: '#03594D',
  },
  tagChipClose: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 16,
    color: '#03594D',
    lineHeight: 18,
  },
  tagInlineInput: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 14,
    color: '#03594D',
    minWidth: 120,
    paddingVertical: 0,
    flexShrink: 1,
  },

  // ── Floating action button (forward)
  fab: {
    position: 'absolute',
    bottom: 40,
    right: 32,
    width: 84,
    height: 85,
    zIndex: 20,
  },

  // ── Back FAB (symmetric to FAB, orange background)
  backFab: {
    position: 'absolute',
    bottom: 40,
    left: 32,
    width: 84,
    height: 85,
    zIndex: 20,
  },
});
