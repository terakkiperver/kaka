import React, { useEffect, useRef, useCallback } from 'react';
import { View, Animated, Easing, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { NavigationContainer, useFocusEffect } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createStackNavigator, TransitionPresets } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { useAuthStore } from '../store/authStore';
import { useTokenStore } from '../store/tokenStore';
import { useProfileStore } from '../store/profileStore';
import { useSubscriptionStore } from '../store/subscriptionStore';
import { useHomeTourStore } from '../store/homeTourStore';
import { colors, typography } from '../config/designSystem';
import HomeTourOverlay from '../components/home/HomeTourOverlay';
import LibraryTourOverlay from '../components/library/LibraryTourOverlay';

// Screens
import SplashAnimScreen from '../screens/SplashAnimScreen';
import VeniSplashContainer from '../screens/VeniSplashContainer';
import AuthScreen from '../screens/AuthScreen';
import ProfileSetupScreen from '../screens/ProfileSetupScreen';
import HomeScreen from '../screens/HomeScreen';
import ProfileEditScreen from '../screens/profile/ProfileEditScreen';
import StoryFormScreen from '../screens/story/StoryFormScreen';
import StoryGeneratingScreen from '../screens/story/StoryGeneratingScreen';
import StoryReaderScreen from '../screens/story/StoryReaderScreen';
import StoryLibraryScreen from '../screens/story/StoryLibraryScreen';
import AccountScreen from '../screens/account/AccountScreen';
import SubscriptionScreen from '../screens/account/SubscriptionScreen';
import SoundsScreen from '../screens/SoundsScreen';
import TokenPurchaseScreen from '../screens/TokenPurchaseScreen';
import VoiceCloneScreen from '../screens/account/VoiceCloneScreen';

import {
  RootStackParamList,
  MainTabParamList,
  HomeStackParamList,
  LibraryStackParamList,
  AccountStackParamList,
} from '../types';
import i18n from '../i18n';

const RootStack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
const HomeStack = createStackNavigator<HomeStackParamList>();
const LibraryStack = createNativeStackNavigator<LibraryStackParamList>();
const AccountStack = createNativeStackNavigator<AccountStackParamList>();

// T3 — Lift: 20px rise + fade + tiny back-easing overshoot
const liftTransition = {
  cardStyleInterpolator: ({ current: { progress } }: any) => ({
    cardStyle: {
      opacity: progress,
      transform: [
        {
          translateY: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [20, 0],
          }),
        },
      ],
    },
    overlayStyle: { opacity: 0 },
  }),
  transitionSpec: {
    open: {
      animation: 'timing' as const,
      config: { duration: 640, easing: Easing.out(Easing.back(1.2)) },
    },
    close: {
      animation: 'timing' as const,
      config: { duration: 500, easing: Easing.in(Easing.ease) },
    },
  },
};

// ─── Stack navigators (native iOS transitions) ──────────────────────────────

function HomeNavigator() {
  return (
    <HomeStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: '#FAFBF7' },
        headerTintColor: colors.primary,
        headerTitleStyle: { fontWeight: '700', fontSize: typography.fontSize.base },
        ...TransitionPresets.SlideFromRightIOS,
      }}
    >
      <HomeStack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
      <HomeStack.Screen
        name="ProfileCreate"
        component={ProfileSetupScreen}
        options={{ headerShown: false }}
      />
      <HomeStack.Screen
        name="ProfileEdit"
        component={ProfileEditScreen}
        options={{ title: i18n.t('nav.editProfile') }}
      />
      <HomeStack.Screen
        name="StoryForm"
        component={StoryFormScreen}
        options={{ headerShown: false, ...liftTransition }}
      />
      <HomeStack.Screen name="StoryGenerating" component={StoryGeneratingScreen} options={{ headerShown: false }} />
      <HomeStack.Screen
        name="StoryReader"
        component={StoryReaderScreen}
        options={{ headerShown: false, ...liftTransition }}
      />
    </HomeStack.Navigator>
  );
}

function LibraryNavigator() {
  return (
    <LibraryStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.accent },
        headerTintColor: colors.primary,
        headerTitleStyle: { fontWeight: '700', fontSize: typography.fontSize.base },
        contentStyle: { backgroundColor: '#FAFBF7' },
        animation: 'default',
      }}
    >
      <LibraryStack.Screen name="Library" component={StoryLibraryScreen} options={{ headerShown: false }} />
      <LibraryStack.Screen
        name="StoryReader"
        component={StoryReaderScreen}
        options={{ headerShown: false, animation: 'fade' }}
      />
    </LibraryStack.Navigator>
  );
}

function AccountNavigator() {
  return (
    <AccountStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.accent },
        headerTintColor: colors.primary,
        headerTitleStyle: { fontWeight: '700', fontSize: typography.fontSize.base },
      }}
    >
      <AccountStack.Screen name="Account" component={AccountScreen} options={{ headerShown: false }} />
      <AccountStack.Screen
        name="Subscription"
        component={SubscriptionScreen}
        options={{ title: i18n.t('nav.premium') }}
      />
    </AccountStack.Navigator>
  );
}

// ─── T1: Bloom — scale up from 0.94 + fade (Home) ───────────────────────────

function withBloom<P extends object>(WrappedComponent: React.ComponentType<P>) {
  return function BloomWrapper(props: P) {
    const progress = useRef(new Animated.Value(0)).current;

    useFocusEffect(
      useCallback(() => {
        progress.setValue(0);
        Animated.timing(progress, {
          toValue: 1,
          duration: 760,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }, [])
    );

    const opacity = progress;
    const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] });

    return (
      <Animated.View style={{ flex: 1, backgroundColor: '#FAFBF7', opacity, transform: [{ scale }] }}>
        <WrappedComponent {...props} />
      </Animated.View>
    );
  };
}

// ─── T2: Dissolve — settle down from 1.03 + fade (Library) ──────────────────

function withDissolve<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  backgroundColor: string
) {
  return function DissolveWrapper(props: P) {
    const progress = useRef(new Animated.Value(0)).current;

    useFocusEffect(
      useCallback(() => {
        progress.setValue(0);
        Animated.timing(progress, {
          toValue: 1,
          duration: 700,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }).start();
      }, [])
    );

    const opacity = progress;
    const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [1.03, 1] });

    return (
      <Animated.View style={{ flex: 1, backgroundColor, opacity, transform: [{ scale }] }}>
        <WrappedComponent {...props} />
      </Animated.View>
    );
  };
}

const HomeNavigatorFade = withDissolve(HomeNavigator, '#FAFBF7');
const LibraryNavigatorFade = withDissolve(LibraryNavigator, '#FAFBF7');

// ─── Solar SVG Icons ─────────────────────────────────────────────────────────

function HomeIcon({ size = 24, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2 12.204c0-2.289 0-3.433.52-4.381c.518-.949 1.467-1.537 3.364-2.715l2-1.241C9.889 2.622 10.892 2 12 2s2.11.622 4.116 1.867l2 1.241c1.897 1.178 2.846 1.766 3.365 2.715S22 9.915 22 12.203v1.522c0 3.9 0 5.851-1.172 7.063S17.771 22 14 22h-4c-3.771 0-5.657 0-6.828-1.212S2 17.626 2 13.725z"
        stroke={color}
        strokeWidth={1.5}
      />
      <Path
        d="M12 15v3"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function AddIcon({ size = 24, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 5v14M5 12h14"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function LibraryIcon({ size = 24, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 8c0-2.828 0-4.243.879-5.121C5.757 2 7.172 2 10 2h4c2.828 0 4.243 0 5.121.879C20 3.757 20 5.172 20 8v8c0 2.828 0 4.243-.879 5.121C18.243 22 16.828 22 14 22h-4c-2.828 0-4.243 0-5.121-.879C4 20.243 4 18.828 4 16z"
        stroke={color}
        strokeWidth={1.5}
      />
      <Path
        d="M19.898 16h-12c-.93 0-1.395 0-1.777.102A3 3 0 0 0 4 18.224"
        stroke={color}
        strokeWidth={1.5}
      />
      <Path
        d="M8 7h8m-8 3.5h5m0 5.5v3.53c0 .276 0 .414-.095.47s-.224-.006-.484-.13l-1.242-.59c-.088-.04-.132-.062-.179-.062s-.091.021-.179.063l-1.242.59c-.26.123-.39.185-.484.129C9 19.944 9 19.806 9 19.53v-3.08"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function AnimatedNavCircleButton({
  onPress,
  selected,
  children,
  circleSize = 56,
}: {
  onPress: () => void;
  selected?: boolean;
  children: React.ReactNode;
  circleSize?: number;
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
      style={[navStyles.navBtnOuter, { width: circleSize + 2, height: circleSize + 4 }]}
    >
      <View style={[navStyles.navBtnShadow, { width: circleSize, height: circleSize }]} />
      <Animated.View
        style={[
          navStyles.navBtnFront,
          { width: circleSize, height: circleSize, transform: [{ translateX }, { translateY }] },
          selected && navStyles.navBtnFrontPressed,
        ]}
      >
        {children}
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Floating Navigation Bar ─────────────────────────────────────────────────

function FloatingNavBar({ state, navigation, insets }: any) {
  const { profiles } = useProfileStore();
  const registerTarget = useHomeTourStore((s) => s.registerTarget);
  const createRef = useRef<View>(null);
  const libraryRef = useRef<View>(null);

  const activeTab = state.routes[state.index].name;
  const activeRoute = state.routes[state.index];
  const stackState = activeRoute.state;
  const TAB_ROOTS: Record<string, string> = {
    HomeTab: 'Home',
    LibraryTab: 'Library',
  };
  const currentScreenName = stackState?.routes?.[stackState.index ?? 0]?.name ?? TAB_ROOTS[activeTab];
  const isDeepInStack = currentScreenName !== TAB_ROOTS[activeTab];
  const onHomeRoot = activeTab === 'HomeTab' && currentScreenName === 'Home';

  useEffect(() => {
    if (!onHomeRoot) return;
    const id = setTimeout(() => {
      createRef.current?.measureInWindow((x, y, width, height) => {
        if (width > 0 && height > 0) registerTarget('create', { x, y, width, height });
      });
      libraryRef.current?.measureInWindow((x, y, width, height) => {
        if (width > 0 && height > 0) registerTarget('library', { x, y, width, height });
      });
    }, 300);
    return () => clearTimeout(id);
  }, [onHomeRoot, registerTarget]);

  if (isDeepInStack) return null;

  const onPressCreate = () => {
    if (profiles.length === 0) {
      navigation.navigate('HomeTab', { screen: 'ProfileCreate' });
    } else {
      navigation.navigate('HomeTab', {
        screen: 'StoryForm',
        params: {
          profileId: profiles[0].profile_id,
          profileName: profiles[0].child_name,
        },
      });
    }
  };

  const bottomOffset = Math.max(insets?.bottom ?? 0, 16) + 24;

  return (
    <View
      pointerEvents="box-none"
      style={[navStyles.wrapper, { bottom: bottomOffset }]}
    >
      <View
        style={[
          navStyles.pill,
          { backgroundColor: 'rgba(250, 251, 247, 0.4)' },
        ]}
      >
        <AnimatedNavCircleButton
          onPress={() => navigation.navigate('HomeTab', { screen: 'Home' })}
          selected={activeTab === 'HomeTab'}
          circleSize={52}
        >
          <HomeIcon
            size={24}
            color={activeTab === 'HomeTab' ? '#83EEA6' : 'rgba(3,89,77,0.7)'}
          />
        </AnimatedNavCircleButton>

        <View ref={createRef} collapsable={false}>
          <AnimatedNavCircleButton
            onPress={onPressCreate}
            circleSize={60}
          >
            <AddIcon size={30} color={colors.primary} />
          </AnimatedNavCircleButton>
        </View>

        <View ref={libraryRef} collapsable={false}>
          <AnimatedNavCircleButton
            onPress={() => navigation.navigate('LibraryTab', { screen: 'Library' })}
            selected={activeTab === 'LibraryTab'}
            circleSize={52}
          >
            <LibraryIcon
              size={24}
              color={activeTab === 'LibraryTab' ? '#83EEA6' : 'rgba(3,89,77,0.7)'}
            />
          </AnimatedNavCircleButton>
        </View>
      </View>
    </View>
  );
}

const navStyles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 100,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 100,
    paddingHorizontal: 10,
    paddingVertical: 8,
    width: 304,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.28,
    shadowRadius: 28,
    elevation: 18,
  },
  navBtnOuter: {
    paddingLeft: 2,
    paddingBottom: 4,
  },
  navBtnShadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    backgroundColor: '#03594D',
    borderRadius: 999,
  },
  navBtnFront: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#03594D',
    backgroundColor: '#83EEA6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnFrontPressed: {
    backgroundColor: '#03594D',
  },
});


// ─── Main Tabs ────────────────────────────────────────────────────────────────

function MainTabs() {
  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        tabBar={(props) => <FloatingNavBar {...props} />}
        screenOptions={({ route }) => ({
          headerShown: false,
          animation: 'none',
          sceneStyle: {
            backgroundColor: '#FAFBF7',
          },
        })}
      >
        <Tab.Screen name="HomeTab" component={HomeNavigatorFade} />
        <Tab.Screen name="LibraryTab" component={LibraryNavigatorFade} />
      </Tab.Navigator>
      <HomeTourOverlay />
      <LibraryTourOverlay />
    </View>
  );
}

export default function AppNavigator() {
  const { initialize } = useAuthStore();
  const authUserId = useAuthStore((s) => s.user?.id);
  const hydrateTokens = useTokenStore((s) => s.hydrate);
  const initRevenueCat = useSubscriptionStore((s) => s.initialize);
  const syncRevenueCatIdentity = useSubscriptionStore((s) => s.syncRevenueCatIdentity);
  const { i18n: i18nInstance } = useTranslation();

  useEffect(() => {
    initialize();
    void initRevenueCat();
  }, [initialize, initRevenueCat]);

  useEffect(() => {
    if (!authUserId) return;
    void hydrateTokens();
  }, [authUserId, hydrateTokens]);

  useEffect(() => {
    void syncRevenueCatIdentity();
  }, [authUserId, syncRevenueCatIdentity]);

  return (
    <NavigationContainer key={i18nInstance.language}>
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        {/* Splash = short brand anim → VeniSplash = intro + pager */}
        <RootStack.Screen name="Splash" component={SplashAnimScreen} />
        <RootStack.Screen
          name="VeniSplash"
          component={VeniSplashContainer}
          options={{ animation: 'fade', animationDuration: 400 }}
        />
        <RootStack.Screen
          name="Onboarding"
          component={VeniSplashContainer}
          options={{ animation: 'fade', animationDuration: 700 }}
        />
        <RootStack.Screen name="Auth" component={AuthScreen} />
        <RootStack.Screen
          name="ProfileSetup"
          component={ProfileSetupScreen}
          options={{ animation: 'slide_from_bottom' }}
        />
        <RootStack.Screen name="Main" component={MainTabs} />
        <RootStack.Screen
          name="Sounds"
          component={SoundsScreen}
          options={{ headerShown: false, animation: 'fade' }}
        />
        <RootStack.Screen
          name="VoiceClone"
          component={VoiceCloneScreen}
          options={{ headerShown: false, animation: 'fade' }}
        />
        <RootStack.Screen
          name="TokenPurchase"
          component={TokenPurchaseScreen}
          options={{
            headerShown: false,
            presentation: 'modal',
            animation: 'slide_from_bottom',
          }}
        />
        <RootStack.Screen
          name="AccountTab"
          component={AccountNavigator}
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
