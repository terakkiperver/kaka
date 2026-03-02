import React, { useEffect, useRef } from 'react';
import { View, Animated, Easing, ActivityIndicator, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { NavigationContainer, useIsFocused } from '@react-navigation/native';
import { createStackNavigator, TransitionPresets } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { useAuthStore } from '../store/authStore';
import { useProfileStore } from '../store/profileStore';
import { colors, typography } from '../config/designSystem';

// Screens
import AuthScreen from '../screens/AuthScreen';
import HomeScreen from '../screens/HomeScreen';
import ProfileCreateScreen from '../screens/profile/ProfileCreateScreen';
import ProfileEditScreen from '../screens/profile/ProfileEditScreen';
import StoryChoiceScreen from '../screens/story/StoryChoiceScreen';
import StoryFormScreen from '../screens/story/StoryFormScreen';
import CustomizeStoryScreen from '../screens/story/CustomizeStoryScreen';
import StoryGeneratingScreen from '../screens/story/StoryGeneratingScreen';
import StoryReaderScreen from '../screens/story/StoryReaderScreen';
import StoryLibraryScreen from '../screens/story/StoryLibraryScreen';
import AccountScreen from '../screens/account/AccountScreen';
import SubscriptionScreen from '../screens/account/SubscriptionScreen';

import {
  RootStackParamList,
  MainTabParamList,
  HomeStackParamList,
  LibraryStackParamList,
  AccountStackParamList,
} from '../types';

const RootStack = createStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
const HomeStack = createStackNavigator<HomeStackParamList>();
const LibraryStack = createStackNavigator<LibraryStackParamList>();
const AccountStack = createStackNavigator<AccountStackParamList>();

const screenOptions = {
  headerStyle: { backgroundColor: colors.accent },
  headerTintColor: colors.primary,
  headerTitleStyle: { fontWeight: '700' as const, fontSize: typography.fontSize.base },
};

// ─── Custom transitions ───────────────────────────────────────────────────────

const springConfig = {
  animation: 'spring' as const,
  config: { stiffness: 300, damping: 28, mass: 0.8, overshootClamping: false, restDisplacementThreshold: 0.01, restSpeedThreshold: 0.01 },
};

// Snappy spring slide-from-right for forward navigation
const SpringSlideFromRight = {
  ...TransitionPresets.SlideFromRightIOS,
  transitionSpec: { open: springConfig, close: springConfig },
};

// Fade + subtle scale-up for StoryReader (content reveal)
const FadeScale = {
  cardStyleInterpolator: ({ current }: any) => ({
    cardStyle: {
      opacity: current.progress,
      transform: [{
        scale: current.progress.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }),
      }],
    },
  }),
  transitionSpec: {
    open: { animation: 'timing' as const, config: { duration: 220 } },
    close: { animation: 'timing' as const, config: { duration: 180 } },
  },
};

// Spring modal slide-up for Account screen
const modalSpringConfig = {
  animation: 'spring' as const,
  config: { stiffness: 260, damping: 28, mass: 1, overshootClamping: false, restDisplacementThreshold: 0.01, restSpeedThreshold: 0.01 },
};
const ModalSlideUp = {
  ...TransitionPresets.ModalSlideFromBottomIOS,
  transitionSpec: { open: modalSpringConfig, close: modalSpringConfig },
};

// Fade-only transition used for StoryChoice
const FadeOnly350 = {
  cardStyleInterpolator: ({ current }: any) => ({
    cardStyle: {
      opacity: current.progress,
    },
  }),
  transitionSpec: {
    open: { animation: 'timing' as const, config: { duration: 350, easing: Easing.inOut(Easing.ease) } },
    close: { animation: 'timing' as const, config: { duration: 350, easing: Easing.inOut(Easing.ease) } },
  },
};

function HomeNavigator() {
  return (
    <HomeStack.Navigator screenOptions={screenOptions}>
      <HomeStack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
      <HomeStack.Screen name="ProfileCreate" component={ProfileCreateScreen} options={{ title: 'Yeni Profil', ...SpringSlideFromRight }} />
      <HomeStack.Screen name="ProfileEdit" component={ProfileEditScreen} options={{ title: 'Profil Düzenle', ...SpringSlideFromRight }} />
      <HomeStack.Screen name="StoryChoice" component={StoryChoiceScreen} options={{ headerShown: false, ...FadeOnly350 }} />
      <HomeStack.Screen name="StoryForm" component={StoryFormScreen} options={{ headerShown: false, ...SpringSlideFromRight }} />
      <HomeStack.Screen name="CustomizeStory" component={CustomizeStoryScreen} options={{ headerShown: false, ...SpringSlideFromRight }} />
      <HomeStack.Screen name="StoryGenerating" component={StoryGeneratingScreen} options={{ headerShown: false, ...SpringSlideFromRight }} />
      <HomeStack.Screen name="StoryReader" component={StoryReaderScreen} options={{ title: 'Hikayeniz', ...FadeScale }} />
    </HomeStack.Navigator>
  );
}

function LibraryNavigator() {
  return (
    <LibraryStack.Navigator screenOptions={screenOptions}>
      <LibraryStack.Screen name="Library" component={StoryLibraryScreen} options={{ headerShown: false }} />
      <LibraryStack.Screen name="StoryReader" component={StoryReaderScreen} options={{ title: 'Hikayeniz', ...FadeScale }} />
    </LibraryStack.Navigator>
  );
}

function withTabCrossfade(WrappedComponent: React.ComponentType<any>) {
  return function TabCrossfadeScreen(props: any) {
    const isFocused = useIsFocused();
    const opacity = useRef(new Animated.Value(isFocused ? 1 : 0)).current;

    useEffect(() => {
      Animated.timing(opacity, {
        toValue: isFocused ? 1 : 0,
        duration: 350,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }).start();
    }, [isFocused, opacity]);

    return (
      <Animated.View
        style={[tabTransitionStyles.scene, { opacity }]}
        pointerEvents={isFocused ? 'auto' : 'none'}
      >
        <WrappedComponent {...props} />
      </Animated.View>
    );
  };
}

const HomeNavigatorCrossfade = withTabCrossfade(HomeNavigator);
const LibraryNavigatorCrossfade = withTabCrossfade(LibraryNavigator);

function AccountNavigator() {
  return (
    <AccountStack.Navigator screenOptions={screenOptions}>
      <AccountStack.Screen name="Account" component={AccountScreen} options={{ headerShown: false }} />
      <AccountStack.Screen name="Subscription" component={SubscriptionScreen} options={{ title: 'Premium' }} />
    </AccountStack.Navigator>
  );
}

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

// ─── Floating Navigation Bar ─────────────────────────────────────────────────

function FloatingNavBar({ state, navigation, insets }: any) {
  const { profiles } = useProfileStore();
  const activeTab = state.routes[state.index].name;
  const activeRoute = state.routes[state.index];
  const stackState = activeRoute.state;
  const TAB_ROOTS: Record<string, string> = {
    HomeTab: 'Home',
    LibraryTab: 'Library',
  };
  const currentScreenName = stackState?.routes?.[stackState.index ?? 0]?.name ?? TAB_ROOTS[activeTab];
  const isDeepInStack = currentScreenName !== TAB_ROOTS[activeTab];
  if (isDeepInStack) return null;

  const onPressCreate = () => {
    if (profiles.length === 0) {
      navigation.navigate('HomeTab', { screen: 'ProfileCreate' });
    } else {
      navigation.navigate('HomeTab', {
        screen: 'StoryChoice',
        params: {
          profileId: profiles[0].profile_id,
          profileName: profiles[0].child_name,
        },
      });
    }
  };

  const bottomOffset = Math.max(insets?.bottom ?? 0, 16) + 24;

  return (
    // pointerEvents="box-none" lets touches pass through the invisible wrapper
    // so the screens behind the nav remain interactive
    <View
      pointerEvents="box-none"
      style={[navStyles.wrapper, { bottom: bottomOffset }]}
    >
      <View style={navStyles.pill}>
        {/* Home — solar:home-2-linear */}
        <TouchableOpacity
          onPress={() => navigation.navigate('HomeTab')}
          style={[navStyles.btn, activeTab === 'HomeTab' && navStyles.btnActive]}
          activeOpacity={0.75}
        >
          <HomeIcon
            size={24}
            color={activeTab === 'HomeTab' ? colors.primary : 'rgba(3,89,77,0.45)'}
          />
        </TouchableOpacity>

        {/* Create — solar:add-linear, elevated */}
        <TouchableOpacity
          onPress={onPressCreate}
          style={[navStyles.btn, navStyles.createBtn]}
          activeOpacity={0.8}
        >
          <AddIcon size={32} color="#ffffff" />
        </TouchableOpacity>

        {/* Library — solar:book-bookmark-linear */}
        <TouchableOpacity
          onPress={() => navigation.navigate('LibraryTab')}
          style={[navStyles.btn, activeTab === 'LibraryTab' && navStyles.btnActive]}
          activeOpacity={0.75}
        >
          <LibraryIcon
            size={24}
            color={activeTab === 'LibraryTab' ? colors.primary : 'rgba(3,89,77,0.45)'}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const navStyles = StyleSheet.create({
  // Absolutely positioned — floats over screen content like the HTML `absolute bottom-10`
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 100,
  },
  // Matches HTML: `bg-[#83EEA6] rounded-full p-1.5 flex justify-between border border-white/20`
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.accent,
    borderRadius: 100,
    padding: 6,
    width: 280,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    // Ambient shadow (approximates the `blur-2xl` from HTML)
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.4,
    shadowRadius: 28,
    elevation: 18,
  },
  // Home + Library buttons: `w-12 h-12`
  btn: {
    width: 48,
    height: 48,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnActive: {
    backgroundColor: 'rgba(3,89,77,0.1)',
  },
  // Center button: `w-14 h-14 -mt-2 bg-[#03594D] shadow-lg`
  createBtn: {
    width: 56,
    height: 56,
    backgroundColor: colors.primary,
    marginTop: -8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 12,
  },
});

const tabTransitionStyles = StyleSheet.create({
  scene: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
});

// ─── Main Tabs ────────────────────────────────────────────────────────────────

function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <FloatingNavBar {...props} />}
      screenOptions={{ headerShown: false, lazy: false, animation: 'none' }}
    >
      <Tab.Screen name="HomeTab" component={HomeNavigatorCrossfade} />
      <Tab.Screen name="LibraryTab" component={LibraryNavigatorCrossfade} />
    </Tab.Navigator>
  );
}

function SplashScreen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent }}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

export default function AppNavigator() {
  const { session, loading, initialize } = useAuthStore();

  useEffect(() => {
    initialize();
  }, []);

  if (loading) return <SplashScreen />;

  return (
    <NavigationContainer>
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        {true /* DEV: bypass auth */ ? (
          <RootStack.Screen name="Main" component={MainTabs} />
        ) : (
          <RootStack.Screen name="Auth" component={AuthScreen} />
        )}
        {/* Account slides up as a modal over everything */}
        <RootStack.Screen
          name="AccountTab"
          component={AccountNavigator}
          options={{ ...ModalSlideUp, presentation: 'transparentModal', cardOverlayEnabled: true }}
        />
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
