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
              <TouchableOpacity onPress={() => removeTag(i)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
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

// ─── Form data ────────────────────────────────────────────────────────────────

const PURPOSE_OPTIONS = [
  { value: 'Supporting Bedtime Transition', label: 'uykuya geçiş' },
  { value: 'Emotional Growth', label: 'duygusal gelişim' },
  { value: 'Teaching English', label: 'ingilizce' },
  { value: 'Moral Values', label: 'ahlaki değerler' },
];

const CONCEPT_OPTIONS = [
  { value: 'Sharing', label: 'paylaşma' },
  { value: 'Kindness', label: 'nezaket' },
  { value: 'Patience', label: 'sabır' },
  { value: 'Courage', label: 'cesaret' },
  { value: 'Honesty', label: 'dürüstlük' },
  { value: 'Friendship', label: 'arkadaşlık' },
  { value: 'Empathy', label: 'empati' },
  { value: 'Responsibility', label: 'sorumluluk' },
];

const LENGTH_OPTIONS = [
  { value: 'short', label: 'kısa' },
  { value: 'medium', label: 'orta' },
  { value: 'long', label: 'uzun' },
];

const FOREIGN_WORDS_OPTIONS = [
  { value: 'none', label: 'hiç' },
  { value: 'few', label: 'az' },
  { value: 'some', label: 'bazı' },
  { value: 'phrases', label: 'ifadeler' },
];

const PERSPECTIVE_OPTIONS = [
  { value: 'first_person', label: 'içinde (ben/biz)' },
  { value: 'third_person', label: 'dışarıdan (o)' },
];

const INCLUDE_NAME_OPTIONS = [
  { value: 'yes', label: 'evet' },
  { value: 'no', label: 'hayır' },
];

// ─── Screen ──────────────────────────────────────────────────────────────────

export default function StoryFormScreen() {
  const navigation = useNavigation<Nav>();
  const rootNav = useNavigation<any>();
  const { params } = useRoute<RouteType>();

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1); // 1 = next (slide from right), -1 = back (from left)

  // Step 1
  const [mainPurpose, setMainPurpose] = useState('');
  const [conceptValues, setConceptValues] = useState<string[]>([]);

  // Step 2
  const [length, setLength] = useState<StoryFormData['length']>('medium');
  const [foreignWords, setForeignWords] = useState<StoryFormData['foreign_words']>('none');
  const [specialWords, setSpecialWords] = useState<string[]>([]);

  // Step 3
  const [perspective, setPerspective] = useState<StoryFormData['perspective']>('third_person');
  const [includeChildName, setIncludeChildName] = useState<StoryFormData['include_child_name']>('no');
  const [favorites, setFavorites] = useState<string[]>([]);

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
    // Top-left chevron always goes back to StoryChoiceScreen (one step back from root)
    navigation.pop();
  };

  const handleNext = () => {
    if (step === 0 && !mainPurpose) return;
    if (step < 2) {
      goToStep(step + 1);
      return;
    }
    navigation.navigate('StoryGenerating', {
      profileId: params.profileId,
      formData: {
        profile_id: params.profileId,
        main_purpose: mainPurpose,
        concept_value: conceptValues.join(', ') || undefined,
        foreign_words: foreignWords,
        special_words: specialWords,
        favorites: favorites,
        perspective,
        include_child_name: includeChildName,
        length,
      },
    });
  };

  const toggleConcept = (value: string) =>
    setConceptValues(prev =>
      prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value],
    );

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

      {/* Progress bar — 3 segments */}
      <View style={styles.progressRow}>
        {[0, 1, 2].map(i => (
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
            <Text style={styles.title}>HİKAYE TERCİHLERİ</Text>
            <Text style={styles.pageNum}>{step + 1}/3</Text>
          </View>

          {/* ── Step 1 ─────────────────────────────────────────── */}
          {step === 0 && (
            <StepTransition step={step} direction={direction}>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Hikayenin amacı ne olsun?</Text>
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
                  {'Öğretmek istediğiniz nedir?\n'}
                  <Text style={styles.sectionSub}>(İsteğe bağlı)</Text>
                </Text>
                <View style={styles.pillsWrap}>
                  {CONCEPT_OPTIONS.map(opt => (
                    <AnimatedPillButton
                      key={opt.value}
                      label={opt.label}
                      selected={conceptValues.includes(opt.value)}
                      onPress={() => toggleConcept(opt.value)}
                    />
                  ))}
                </View>
              </View>
            </StepTransition>
          )}

          {/* ── Step 2 ─────────────────────────────────────────── */}
          {step === 1 && (
            <StepTransition step={step} direction={direction}>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  Yabancı kelimeler dahil edilsin mi?
                </Text>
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
                  {'Çocuğunuzun sevdiği/zorlandığı kelimeler\n'}
                  <Text style={styles.sectionSub}>(isteğe bağlı)</Text>
                </Text>
                <NeoTagInput
                  tags={specialWords}
                  onTagsChange={setSpecialWords}
                  placeholder="kelime yazın, enter’a basın"
                />
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {'Sevdiği hayvanlar, karakterler\n'}
                  <Text style={styles.sectionSub}>(isteğe bağlı)</Text>
                </Text>
                <NeoTagInput
                  tags={favorites}
                  onTagsChange={setFavorites}
                  placeholder="kelime yazın, enter’a basın"
                />
              </View>
            </StepTransition>
          )}

          {/* ── Step 3 ─────────────────────────────────────────── */}
          {step === 2 && (
            <StepTransition step={step} direction={direction}>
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
                <Text style={styles.sectionTitle}>
                  Çocuğun adı hikayede olsun mu?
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

          {/* Bottom breathing room for FAB */}
          <View style={{ height: 120 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Back FAB — visible on steps 2 and 3 */}
      {step > 0 && <AnimatedBackFAB onPress={handleBack} />}

      {/* Forward FAB */}
      <AnimatedFAB onPress={handleNext} />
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

  // ── Progress
  progressRow: {
    flexDirection: 'row',
    gap: 16,
    paddingHorizontal: 32,
    paddingTop: 100,
    paddingBottom: 20,
  },
  progressSeg: {
    flex: 1,
    height: 3,
    borderRadius: 999,
  },
  progressOn: { backgroundColor: '#03594D' },
  progressOff: { backgroundColor: '#D1D99B' },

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
