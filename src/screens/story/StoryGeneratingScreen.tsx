import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, Animated, Alert,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useStoryStore } from '../../store/storyStore';
import { colors, spacing, typography, borderRadius } from '../../config/designSystem';
import { HomeStackParamList, StoryGenerationRequest } from '../../types';

type Nav = StackNavigationProp<HomeStackParamList>;
type Route = RouteProp<HomeStackParamList, 'StoryGenerating'>;

const LOADING_MESSAGES = [
  '✨ Hikayeniz oluşturuluyor...',
  '🌙 Karakterler hayata geçiyor...',
  '📖 Sayfalar yazılıyor...',
  '🎨 Dünya şekilleniyor...',
  '⭐ Son dokunuşlar yapılıyor...',
];

export default function StoryGeneratingScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Route>();
  const { generateStory, quotaExceeded, error, clearError } = useStoryStore();

  const spinAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const msgIndex = useRef(0);
  const [msgText, setMsgText] = React.useState(LOADING_MESSAGES[0]);

  // Spin animation
  useEffect(() => {
    Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 1200,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  // Cycle messages
  useEffect(() => {
    const interval = setInterval(() => {
      msgIndex.current = (msgIndex.current + 1) % LOADING_MESSAGES.length;
      Animated.sequence([
        Animated.timing(fadeAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
      ]).start();
      setMsgText(LOADING_MESSAGES[msgIndex.current]);
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  // Generate story on mount
  useEffect(() => {
    const { formData } = params;

    const request: StoryGenerationRequest = {
      profile_id: formData.profile_id,
      goals: {
        main_goal: formData.main_purpose,
        concept: formData.concept_value,
      },
      preferences: {
        foreign_words: formData.foreign_words,
        special_words: formData.special_words,
        interests: formData.favorites,
        story_participation: formData.perspective === 'first_person' ? 'inside' : 'outside',
        length: formData.length,
        include_child_name: formData.include_child_name === 'yes',
      },
    };

    generateStory(request).then((story) => {
      if (story) {
        navigation.replace('StoryReader', { storyId: story.story_id, story });
      }
    });
  }, []);

  // Handle quota exceeded
  useEffect(() => {
    if (quotaExceeded) {
      navigation.replace('StoryReader', { storyId: 'quota' });
    }
  }, [quotaExceeded]);

  // Handle general API error — show alert then go back so user isn't stuck
  useEffect(() => {
    if (error) {
      Alert.alert(
        'Hikaye Oluşturulamadı',
        error,
        [{ text: 'Geri Dön', onPress: () => { clearError(); navigation.goBack(); } }]
      );
    }
  }, [error]);

  const spin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.spinnerContainer}>
          <Animated.View style={[styles.spinnerOuter, { transform: [{ rotate: spin }] }]} />
          <View style={styles.spinnerInner}>
            <Text style={styles.spinnerEmoji}>📚</Text>
          </View>
        </View>

        <Animated.Text style={[styles.message, { opacity: fadeAnim }]}>
          {msgText}
        </Animated.Text>

        <Text style={styles.hint}>
          Bu işlem 5-10 saniye sürebilir
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgPink },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  spinnerContainer: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  spinnerOuter: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: colors.accent,
    borderTopColor: colors.primary,
  },
  spinnerInner: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.accent,
    borderWidth: 2.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinnerEmoji: { fontSize: 36 },
  message: {
    fontSize: typography.fontSize.xl,
    fontWeight: '700',
    color: colors.primary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  hint: {
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
