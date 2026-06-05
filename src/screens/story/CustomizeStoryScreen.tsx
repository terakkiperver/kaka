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
import { textInputStoryContentProps } from '../../utils/textInputLocaleProps';
import { getStoryGenerationTokenCost } from '../../utils/storyTokenCost';
import LibrarySourceToggle from '../../components/library/LibrarySourceToggle';
import StoryVeniCost from '../../components/ui/StoryVeniCost';
import {
  STORY_FORM_FAB_BOTTOM,
  STORY_FORM_FAB_INNER_GAP,
  STORY_FORM_FAB_SIZE,
} from '../../config/storyFormFabLayout';
import StoryGenerationConfirmModal from '../../components/ui/StoryGenerationConfirmModal';
import VoiceClonePromptModal from '../../components/ui/VoiceClonePromptModal';
import VoiceClonePickerModal from '../../components/ui/VoiceClonePickerModal';
import { features } from '../../config/features';
import { hasStoryReferenceMp3 } from '../../voiceClone/storyReferenceAudio';
import { narrationStretchToggleWidth } from './narrationToggleLayout';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type Nav = StackNavigationProp<HomeStackParamList>;
type RouteType = RouteProp<HomeStackParamList, 'CustomizeStory'>;

const PRESET_META = [
  { id: 'cinderella', emoji: '👠' },
  { id: 'threebears', emoji: '🐻' },
  { id: 'redhood', emoji: '🐺' },
  { id: 'sleepbeauty', emoji: '🌹' },
  { id: 'rapunzel', emoji: '🏰' },
] as const;

/** Stable i18n keys (avoids dynamic `preset_${id}` paths that can fail to resolve). */
const PRESET_I18N: Record<
  (typeof PRESET_META)[number]['id'],
  { titleKey: string; descKey: string }
> = {
  cinderella: {
    titleKey: 'customizeStory.presetCinderellaTitle',
    descKey: 'customizeStory.presetCinderellaDesc',
  },
  threebears: {
    titleKey: 'customizeStory.presetThreebearsTitle',
    descKey: 'customizeStory.presetThreebearsDesc',
  },
  redhood: {
    titleKey: 'customizeStory.presetRedhoodTitle',
    descKey: 'customizeStory.presetRedhoodDesc',
  },
  sleepbeauty: {
    titleKey: 'customizeStory.presetSleepbeautyTitle',
    descKey: 'customizeStory.presetSleepbeautyDesc',
  },
  rapunzel: {
    titleKey: 'customizeStory.presetRapunzelTitle',
    descKey: 'customizeStory.presetRapunzelDesc',
  },
};

// ─── StepTransition ───────────────────────────────────────────────────────────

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
      translateX.setValue(direction * SCREEN_WIDTH * 0.3);
      opacity.setValue(0);
    };
  }, [step, direction, translateX, opacity]);

  return (
    <Animated.View style={[styles.stepContainer, { transform: [{ translateX }], opacity }]}>
      {children}
    </Animated.View>
  );
}

// ─── ChevronLeft ──────────────────────────────────────────────────────────────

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

// ─── AnimatedTaleCard ─────────────────────────────────────────────────────────
// Full-width neo-brutalist card for tale selection.
// Shadow at bottom-left (−4,+4). Selected: dark green fill.

type TaleCard = { id: string; title: string; emoji: string; desc: string };

function AnimatedTaleCard({
  tale,
  selected,
  onPress,
}: {
  tale: TaleCard;
  selected: boolean;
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
      style={styles.taleOuter}
    >
      <View style={styles.taleShadow} />
      <Animated.View
        style={[
          styles.taleFront,
          {
            backgroundColor: selected ? '#03594D' : '#FFFF95',
            transform: [{ translateX }, { translateY }],
          },
        ]}
      >
        <View style={styles.taleFrontText}>
          <Text style={[styles.taleTitle, { color: selected ? '#83EEA6' : '#03594D' }]}>
            {tale.title}
          </Text>
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── AnimatedPillButton ───────────────────────────────────────────────────────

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
      <View style={styles.pillShadow} />
      <Animated.View
        style={[
          styles.pillFront,
          {
            backgroundColor: selected ? '#03594D' : '#FFFF95',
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

// ─── NeoTagInput ──────────────────────────────────────────────────────────────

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
              <TouchableOpacity
                onPress={() => removeTag(i)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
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

// ─── AnimatedFAB ──────────────────────────────────────────────────────────────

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
      <Svg width={84} height={85} viewBox="0 0 84 85" fill="none" style={StyleSheet.absoluteFill}>
        <Circle cx={40} cy={45} r={40} fill="#03594D" />
      </Svg>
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
      <Svg width={84} height={85} viewBox="0 0 84 85" fill="none" style={StyleSheet.absoluteFill}>
        <Circle cx={40} cy={45} r={40} fill="#03594D" />
      </Svg>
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

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function CustomizeStoryScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const rootNav = useNavigation<any>();
  const { params } = useRoute<RouteType>();

  const PRESET_TALES = useMemo(
    () =>
      PRESET_META.map((p) => {
        const keys = PRESET_I18N[p.id];
        return {
          id: p.id,
          emoji: p.emoji,
          title: t(keys.titleKey),
          desc: t(keys.descKey),
        };
      }),
    [t]
  );

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);

  // Step 1
  const [selectedTale, setSelectedTale] = useState('');

  // Step 2
  const [favorites, setFavorites] = useState<string[]>([]);
  const [length, setLength] = useState<StoryFormData['length']>('short');
  const [includeNarration, setIncludeNarration] = useState(true);
  const [showVeniConfirm, setShowVeniConfirm] = useState(false);
  const [showVoiceClonePrompt, setShowVoiceClonePrompt] = useState(false);
  const [showVoiceClonePicker, setShowVoiceClonePicker] = useState(false);
  const [narrationVoiceSource, setNarrationVoiceSource] = useState<'default' | 'clone'>('default');

  useEffect(() => {
    if (!includeNarration) setNarrationVoiceSource('default');
  }, [includeNarration]);

  const useCloneForCost =
    features.grokNarrationVoiceSelectionEnabled &&
    includeNarration &&
    narrationVoiceSource === 'clone';

  const tokenCostThisStory = useMemo(
    () => getStoryGenerationTokenCost(length, includeNarration, 'low', useCloneForCost),
    [length, includeNarration, useCloneForCost],
  );

  const { width: winW } = useWindowDimensions();
  const narrationToggleWidth = useMemo(
    () => narrationStretchToggleWidth(winW),
    [winW],
  );

  const goToStep = useCallback(
    (newStep: number) => {
      setDirection(newStep > step ? 1 : -1);
      setStep(newStep);
    },
    [step],
  );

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
        main_purpose: `Customize: ${selectedTale}`,
        foreign_words: 'none',
        special_words: [],
        favorites,
        include_child_name: 'yes',
        length,
        include_narration: includeNarration,
        use_cloned_narration_voice:
          features.grokNarrationVoiceSelectionEnabled &&
          includeNarration &&
          narrationVoiceSource === 'clone',
      },
    });
  }, [
    navigation,
    params.profileId,
    selectedTale,
    favorites,
    length,
    includeNarration,
    narrationVoiceSource,
  ]);

  const handleNext = () => {
    void (async () => {
      if (step === 0) {
        if (!selectedTale) return;
        goToStep(1);
        return;
      }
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

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <TouchableOpacity onPress={handleTopBack} activeOpacity={0.8} style={styles.backBtn}>
        <ChevronLeft />
                </TouchableOpacity>
      <AnimatedMenuButton
        onPress={() => rootNav.navigate('AccountTab')}
        style={styles.menuBtn}
      />

      <VeniTokenHeaderButton />

      {/* Progress bar — Figma design */}
      <View style={styles.progressRow}>
        <ProgressBar progress={(step + 1) / 2} animated trackColor="#FCCDDC" style={styles.progressBar} />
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
            <Text style={styles.title}>{t('customizeStory.title')}</Text>
          </View>

          {/* ── Step 1: Select a tale ─────────────────────────────── */}
          {step === 0 && (
            <StepTransition step={step} direction={direction}>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{t('customizeStory.selectTale')}</Text>
                <View style={styles.talesWrap}>
                  {PRESET_TALES.map(tale => (
                    <AnimatedTaleCard
                      key={tale.id}
                      tale={tale}
                      selected={selectedTale === tale.id}
                      onPress={() => setSelectedTale(tale.id)}
                    />
                  ))}
                </View>
              </View>
            </StepTransition>
          )}

          {/* ── Step 2: Preferences ───────────────────────────────── */}
          {step === 1 && (
            <StepTransition step={step} direction={direction}>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t('customizeStory.favoritesTitle')}
                  {'\n'}
                  <Text style={styles.sectionSub}>{t('customizeStory.optionalLower')}</Text>
                </Text>
                <NeoTagInput
                  tags={favorites}
                  onTagsChange={setFavorites}
                  placeholder={t('customizeStory.tagPlaceholder')}
                />
              </View>

              <View style={styles.section}>
                <SectionTitleInfo
                  title={t('customizeStory.lengthQuestion')}
                  dialogMaxWidthRatio={0.66}
                  items={[
                    { label: t('storyForm.len_short'), value: t('storyForm.lengthInfoShortValue') },
                    { label: t('storyForm.len_medium'), value: t('storyForm.lengthInfoMediumValue') },
                    { label: t('storyForm.len_long'), value: t('storyForm.lengthInfoLongValue') },
                  ]}
                  infoAccessibilityLabel={t('customizeStory.lengthHint')}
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

            </StepTransition>
          )}

          <View style={{ height: step === 1 ? 140 : 120 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {step === 1 ? (
        <View style={styles.fabCenterCost} pointerEvents="none">
          <StoryVeniCost amount={tokenCostThisStory} />
        </View>
      ) : null}

      {/* Back FAB — only on step 2 */}
      {step > 0 && <AnimatedBackFAB onPress={handleBack} />}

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

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#FCCDDC',
  },

  // ── Header
  backBtn: {
    position: 'absolute',
    left: 24,
    top: 87,
    zIndex: 10,
  },
  menuBtn: {
    position: 'absolute',
    right: 24,
    top: 80,
    zIndex: 10,
  },

  // ── Progress bar (Figma design)
  progressRow: {
    paddingHorizontal: 24,
    paddingTop: 100,
    paddingBottom: 20,
  },
  progressBar: {
    width: '100%',
  },

  // ── Title block
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  stepContainer: {
    width: '100%',
  },
  titleBlock: {
    marginBottom: 32,
    paddingTop: 16,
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

  // ── Animated tale cards (same geometry as AnimatedChoicePill)
  talesWrap: {
    gap: 14,
    alignItems: 'center',
  },
  taleOuter: {
    width: '100%',
    maxWidth: 320,
    paddingLeft: 2,
    paddingBottom: 4,
  },
  taleShadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 2,
    bottom: 0,
    backgroundColor: '#03594D',
    borderRadius: 999,
  },
  taleFront: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#03594D',
    borderRadius: 999,
    paddingHorizontal: 24,
    paddingVertical: 12,
    minHeight: 60,
  },
  taleEmoji: {
    fontSize: 28,
  },
  taleFrontText: {
    flex: 1,
    alignItems: 'center',
  },
  taleTitle: {
    fontFamily: 'MontserratAlternates_500Medium',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  taleDesc: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
    textAlign: 'center',
  },

  // ── Neo-brutalist pill button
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

  // ── FABs
  fab: {
    position: 'absolute',
    bottom: 40,
    right: 32,
    width: 84,
    height: 85,
    zIndex: 20,
  },
  backFab: {
    position: 'absolute',
    bottom: 40,
    left: 32,
    width: 84,
    height: 85,
    zIndex: 20,
  },
});
