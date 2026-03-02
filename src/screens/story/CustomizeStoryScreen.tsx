import React, { useEffect, useState, useRef, useCallback } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import Svg, { Path, Circle } from 'react-native-svg';
import { HomeStackParamList, StoryFormData } from '../../types';
import AnimatedMenuButton from '../../components/ui/AnimatedMenuButton';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type Nav = StackNavigationProp<HomeStackParamList>;
type RouteType = RouteProp<HomeStackParamList, 'CustomizeStory'>;

// ─── Preset tales ─────────────────────────────────────────────────────────────

const PRESET_TALES = [
  { id: 'cinderella', title: 'Külkedisi', emoji: '👠', desc: 'Büyülü balo ve prenses' },
  { id: 'threebears', title: 'Üç Ayı', emoji: '🐻', desc: 'Goldilocks ve üç ayı' },
  { id: 'redhood', title: 'Kırmızı Başlıklı', emoji: '🐺', desc: 'Orman macerası' },
  { id: 'sleepbeauty', title: 'Uyuyan Güzel', emoji: '🌹', desc: 'Büyülü uyku' },
  { id: 'rapunzel', title: 'Rapunzel', emoji: '🏰', desc: 'Uzun saçlı prenses' },
  { id: 'custom', title: 'Kendi Masalım', emoji: '✨', desc: 'Serbest tema' },
];

const PERSPECTIVE_OPTIONS = [
  { value: 'first_person', label: 'içinde (ben/biz)' },
  { value: 'third_person', label: 'dışarıdan (o)' },
];

const LENGTH_OPTIONS = [
  { value: 'short', label: 'kısa' },
  { value: 'medium', label: 'orta' },
  { value: 'long', label: 'uzun' },
];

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

function AnimatedTaleCard({
  tale,
  selected,
  onPress,
}: {
  tale: (typeof PRESET_TALES)[0];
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

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -8] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 5] });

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
          <Text style={[styles.taleDesc, { color: selected ? 'rgba(131,238,166,0.75)' : 'rgba(3,89,77,0.6)' }]}>
            {tale.desc}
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

  const addTag = () => {
    const trimmed = inputValue.trim();
    if (trimmed && !tags.includes(trimmed)) {
      onTagsChange([...tags, trimmed]);
    }
    setInputValue('');
  };

  const removeTag = (index: number) => {
    onTagsChange(tags.filter((_, i) => i !== index));
  };

  return (
    <View style={styles.neoInputOuter}>
      <View style={styles.neoInputShadow} />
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
          />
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
  const navigation = useNavigation<Nav>();
  const rootNav = useNavigation<any>();
  const { params } = useRoute<RouteType>();

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);

  // Step 1
  const [selectedTale, setSelectedTale] = useState('');

  // Step 2
  const [favorites, setFavorites] = useState<string[]>([]);
  const [perspective, setPerspective] = useState<StoryFormData['perspective']>('third_person');
  const [length, setLength] = useState<StoryFormData['length']>('medium');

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

  const handleNext = () => {
    if (step === 0) {
      if (!selectedTale) return;
      goToStep(1);
      return;
    }
    navigation.navigate('StoryGenerating', {
      profileId: params.profileId,
      formData: {
        profile_id: params.profileId,
        main_purpose: `Customize: ${selectedTale}`,
        foreign_words: 'none',
        special_words: [],
        favorites,
        perspective,
        include_child_name: 'no',
        length,
      },
    });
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

      {/* Progress bar — 2 segments */}
      <View style={styles.progressRow}>
        {[0, 1].map(i => (
          <View
            key={i}
            style={[styles.progressSeg, i <= step ? styles.progressOn : styles.progressOff]}
          />
        ))}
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
            <Text style={styles.title}>HİKAYEYİ ÖZELLEŞTİR</Text>
            <Text style={styles.pageNum}>{step + 1}/2</Text>
          </View>

          {/* ── Step 1: Select a tale ─────────────────────────────── */}
          {step === 0 && (
            <StepTransition step={step} direction={direction}>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Bir masal seçin</Text>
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
                  {'Sevdiği hayvanlar, karakterler\n'}
                  <Text style={styles.sectionSub}>(isteğe bağlı)</Text>
                </Text>
                <NeoTagInput
                  tags={favorites}
                  onTagsChange={setFavorites}
                  placeholder="kelime yazın, enter'a basın"
                />
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Hikaye perspektifi nasıl olsun?</Text>
                <View style={styles.pillsWrap}>
                  {PERSPECTIVE_OPTIONS.map(opt => (
                    <AnimatedPillButton
                      key={opt.value}
                      label={opt.label}
                      selected={perspective === opt.value}
                      onPress={() =>
                        setPerspective(opt.value as StoryFormData['perspective'])
                      }
                    />
                  ))}
                </View>
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Hikaye ne kadar uzun olsun?</Text>
                <View style={styles.pillsWrap}>
                  {LENGTH_OPTIONS.map(opt => (
                    <AnimatedPillButton
                      key={opt.value}
                      label={opt.label}
                      selected={length === opt.value}
                      onPress={() => setLength(opt.value as StoryFormData['length'])}
                    />
                  ))}
                </View>
              </View>
            </StepTransition>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Forward FAB */}
      <AnimatedFAB onPress={handleNext} />

      {/* Back FAB — only on step 2 */}
      {step > 0 && <AnimatedBackFAB onPress={handleBack} />}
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

  // ── Progress bar
  progressRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 24,
    paddingTop: 120,
    paddingBottom: 8,
  },
  progressSeg: {
    flex: 1,
    height: 3,
    borderRadius: 999,
  },
  progressOn: { backgroundColor: '#03594D' },
  progressOff: { backgroundColor: '#D1D99B' },

  // ── Title block
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 140,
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
  pageNum: {
    alignSelf: 'flex-end',
    marginTop: 8,
    fontFamily: 'MontserratAlternates_300Light',
    fontSize: 18,
    color: 'rgba(3,89,77,0.8)',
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

  // ── Neo-brutalist tale card
  // Matches SVG: front #FFFF95, #03594D border, pill rx≈29.
  // Shadow offset: −8px left, +5px down (same direction as NeoTextInput).
  // Container: paddingLeft:8, paddingBottom:5 → front at (8,0), shadow at (0,5).
  talesWrap: {
    gap: 14,
  },
  taleOuter: {
    paddingLeft: 8,
    paddingBottom: 5,
  },
  taleShadow: {
    position: 'absolute',
    top: 5,
    left: 0,
    right: 8,
    bottom: 0,
    backgroundColor: '#03594D',
    borderRadius: 40,
  },
  taleFront: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderWidth: 1,
    borderColor: '#03594D',
    borderRadius: 40,
    paddingHorizontal: 24,
    paddingVertical: 16,
    minHeight: 58,
  },
  taleEmoji: {
    fontSize: 28,
  },
  taleFrontText: {
    flex: 1,
  },
  taleTitle: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 15,
    lineHeight: 20,
  },
  taleDesc: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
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
  },
  pillText: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    rowGap: 14,
    columnGap: 16,
  },

  // ── Neo-brutalist tag input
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
