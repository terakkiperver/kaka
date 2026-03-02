import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Animated,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Svg, { Path, Circle, Rect, G, Defs, ClipPath } from 'react-native-svg';
import { useAuthStore } from '../../store/authStore';
import { useProfileStore } from '../../store/profileStore';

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

function KakaFace({ size = 90 }: { size?: number }) {
  const h = size * 0.77;
  return (
    <Svg width={size} height={h} viewBox="0 0 110 85" fill="none">
      <Path
        d="M0 55C0 40.4131 5.79488 26.4239 16.1094 16.1094C26.4239 5.79488 40.4131 0 55 0C69.5869 0 83.5761 5.79488 93.8906 16.1094C104.044 26.2626 109.818 39.9766 109.996 54.3164L110 55V85H0L0 55ZM66 52C66 55.866 69.134 59 73 59C76.866 59 80 55.866 80 52C80 48.134 76.866 45 73 45C69.134 45 66 48.134 66 52ZM48 58C48 58.9193 48.1814 59.8294 48.5332 60.6787C48.885 61.528 49.3998 62.3002 50.0498 62.9502C50.6998 63.6002 51.472 64.115 52.3213 64.4668C53.1706 64.8186 54.0807 65 55 65C55.9193 65 56.8294 64.8186 57.6787 64.4668C58.528 64.115 59.3002 63.6002 59.9502 62.9502C60.6002 62.3002 61.115 61.528 61.4668 60.6787C61.8186 59.8294 62 58.9193 62 58H48ZM30 52C30 55.866 33.134 59 37 59C40.866 59 44 55.866 44 52C44 48.134 40.866 45 37 45C33.134 45 30 48.134 30 52Z"
        fill="#03594D"
      />
    </Svg>
  );
}

// Simple flag representations
function FlagTR({ width = 28, height = 18 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 28 18" fill="none">
      <Rect width={28} height={18} rx={3} fill="#E30A17" />
      <Circle cx={11} cy={9} r={4.5} fill="white" />
      <Circle cx={12.8} cy={9} r={3.5} fill="#E30A17" />
      <Path d="M17.5 9L19.2 6.8L21 9L19.2 11.2L17.5 9Z" fill="white" />
    </Svg>
  );
}

function FlagEN({ width = 20, height = 13 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 20 13" fill="none">
      <Defs>
        <ClipPath id="flagClip">
          <Rect width={20} height={13} fill="white" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#flagClip)">
        <Path d="M20 0H0V13H20V0Z" fill="#F0F0F0"/>
        <Path d="M20 1.625H0V3.25009H20V1.625Z" fill="#D80027"/>
        <Path d="M20 4.87524H0V6.50033H20V4.87524Z" fill="#D80027"/>
        <Path d="M20 8.12476H0V9.74984H20V8.12476Z" fill="#D80027"/>
        <Path d="M20 11.3743H0V12.9994H20V11.3743Z" fill="#D80027"/>
        <Path d="M10 0H0V6.99979H10V0Z" fill="#2E52B2"/>
        <Path d="M3.89837 2.86719L3.73709 3.35H3.21631L3.63762 3.64856L3.47634 4.13137L3.89766 3.83282L4.31897 4.13137L4.15769 3.64856L4.57901 3.35H4.05823L3.89837 2.86719Z" fill="#F0F0F0"/>
        <Path d="M4.05967 5.09341L3.8991 4.6106L3.73782 5.09341H3.21704L3.63836 5.39197L3.47708 5.87478L3.89839 5.57623L4.31971 5.87478L4.15843 5.39197L4.57974 5.09341H4.05967Z" fill="#F0F0F0"/>
        <Path d="M1.85801 5.09341L1.69744 4.6106L1.53616 5.09341H1.01538L1.4367 5.39197L1.27542 5.87478L1.69673 5.57623L2.11805 5.87478L1.95677 5.39197L2.37808 5.09341H1.85801Z" fill="#F0F0F0"/>
        <Path d="M1.69744 2.86719L1.53616 3.35H1.01538L1.4367 3.64856L1.27542 4.13137L1.69673 3.83282L2.11805 4.13137L1.95677 3.64856L2.37808 3.35H1.8573L1.69744 2.86719Z" fill="#F0F0F0"/>
        <Path d="M3.89837 1.12427L3.73709 1.60708H3.21631L3.63762 1.90564L3.47634 2.38845L3.89766 2.0899L4.31897 2.38845L4.15769 1.90564L4.57901 1.60708H4.05823L3.89837 1.12427Z" fill="#F0F0F0"/>
        <Path d="M1.69744 1.12427L1.53616 1.60708H1.01538L1.4367 1.90564L1.27542 2.38845L1.69673 2.0899L2.11805 2.38845L1.95677 1.90564L2.37808 1.60708H1.8573L1.69744 1.12427Z" fill="#F0F0F0"/>
        <Path d="M6.10027 2.86719L5.93899 3.35H5.41821L5.83953 3.64856L5.67825 4.13137L6.09956 3.83282L6.52088 4.13137L6.3596 3.64856L6.78091 3.35H6.26013L6.10027 2.86719Z" fill="#F0F0F0"/>
        <Path d="M6.26084 5.09341L6.10027 4.6106L5.93899 5.09341H5.41821L5.83953 5.39197L5.67825 5.87478L6.09956 5.57623L6.52088 5.87478L6.3596 5.39197L6.78091 5.09341H6.26084Z" fill="#F0F0F0"/>
        <Path d="M8.46323 5.09341L8.30267 4.6106L8.14139 5.09341H7.62061L8.04192 5.39197L7.88064 5.87478L8.30196 5.57623L8.72327 5.87478L8.56199 5.39197L8.98331 5.09341H8.46323Z" fill="#F0F0F0"/>
        <Path d="M8.30193 2.86719L8.14065 3.35H7.61987L8.04119 3.64856L7.87991 4.13137L8.30122 3.83282L8.72254 4.13137L8.56126 3.64856L8.98257 3.35H8.46179L8.30193 2.86719Z" fill="#F0F0F0"/>
        <Path d="M6.10027 1.12427L5.93899 1.60708H5.41821L5.83953 1.90564L5.67825 2.38845L6.09956 2.0899L6.52088 2.38845L6.3596 1.90564L6.78091 1.60708H6.26013L6.10027 1.12427Z" fill="#F0F0F0"/>
        <Path d="M8.30193 1.12427L8.14065 1.60708H7.61987L8.04119 1.90564L7.87991 2.38845L8.30122 2.0899L8.72254 2.38845L8.56126 1.90564L8.98257 1.60708H8.46179L8.30193 1.12427Z" fill="#F0F0F0"/>
      </G>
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

// ─── Language Button ──────────────────────────────────────────────────────────

function LangButton({
  label,
  FlagComp,
  selected,
  onPress,
}: {
  label: string;
  FlagComp: React.ComponentType;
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
      style={styles.langOuter}
    >
      <View style={styles.langShadow} />
      <Animated.View
        style={[
          styles.langFront,
          {
            backgroundColor: selected ? '#03594D' : '#FFFF95',
            transform: [{ translateX: tx }, { translateY: ty }],
          },
        ]}
      >
        <FlagComp />
        <Text style={[styles.langLabel, { color: selected ? '#83EEA6' : '#03594D' }]}>{label}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Upgrade Button ──────────────────────────────────────────────────────────

function UpgradeButton({ label, onPress }: { label: string; onPress: () => void }) {
  const anim = useRef(new Animated.Value(0)).current;
  const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const ty = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

  const onPressIn = () =>
    Animated.timing(anim, { toValue: 1, duration: 90, useNativeDriver: true }).start();
  const onPressOut = () =>
    Animated.spring(anim, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 9 }).start();

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={1}
      style={[styles.langOuter, { width: 150 }]}
    >
      <View style={styles.langShadow} />
      <Animated.View
        style={[
          styles.langFront,
          {
            backgroundColor: '#FEC067',
            transform: [{ translateX: tx }, { translateY: ty }],
          },
        ]}
      >
        <Text style={[styles.langLabel, { fontFamily: 'MontserratAlternates_900Black', color: '#03594D' }]}>
          {label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Sign-out button ──────────────────────────────────────────────────────────

function SignOutButton({ onPress }: { onPress: () => void }) {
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
        <Text style={styles.signOutText}>çıkış yap</Text>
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
}: {
  label: string;
  subtitle?: string;
  onPress: () => void;
  showDivider?: boolean;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -3] });
  const ty = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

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
          <Text style={[styles.settingsRowLabel, { fontFamily: 'MontserratAlternates_600SemiBold' }]}>{label}</Text>
        </View>
        {/* Orange neo-brutalist arrow */}
        <View style={{ paddingLeft: 2, paddingBottom: 2 }}>
          <View
            style={{
              position: 'absolute',
              top: 2,
              left: 0,
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: '#03594D',
            }}
          />
          <Animated.View
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: '#FEC067',
              borderWidth: 1,
              borderColor: '#03594D',
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ translateX: tx }, { translateY: ty }],
            }}
          >
            <ChevronRightIcon />
          </Animated.View>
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

// ─── Modal input ─────────────────────────────────────────────────────────────

function ModalInput({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
}) {
  return (
    <View style={styles.modalInputOuter}>
      <View style={styles.modalInputShadow} />
      <TextInput
        style={styles.modalInputFront}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="rgba(3,89,77,0.35)"
      />
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AccountScreen() {
  const navigation = useNavigation<any>();
  const { user, signOut } = useAuthStore();
  const { profiles, createProfile } = useProfileStore();

  const [activeProfileIdx, setActiveProfileIdx] = useState(0);
  const [showProfVenModal, setShowProfVenModal] = useState(false);
  const [showProfNewModal, setShowProfNewModal] = useState(false);
  const [newChildName, setNewChildName] = useState('');
  const [newBirthDate, setNewBirthDate] = useState('');
  const [selectedLang, setSelectedLang] = useState<'tr' | 'en'>('tr');

  // Swap animation (ProfNep ↔ ProfVen)
  const swapAnim = useRef(new Animated.Value(0)).current;
  const swapping = useRef(false);

  const activeProfile = profiles[activeProfileIdx] ?? null;
  const nepIdx = activeProfileIdx === 0 ? 1 : 0;
  const nepProfile = profiles.length > 1 ? profiles[nepIdx] : null;

  // Animated translateX for swap slide
  const nepTx = swapAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 110] });
  const venTx = swapAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -110] });

  const handleClose = () => {
    navigation.goBack();
  };

  const handleProfNep = () => {
    if (!nepProfile || swapping.current) return;
    swapping.current = true;
    Animated.timing(swapAnim, { toValue: 1, duration: 280, useNativeDriver: true }).start(() => {
      setActiveProfileIdx(nepIdx);
      swapAnim.setValue(0);
      swapping.current = false;
    });
  };

  const handleCreateProfile = async () => {
    if (!newChildName.trim()) return;
    await createProfile({
      child_name: newChildName.trim(),
      birth_date: newBirthDate || '2020-01-01',
    });
    setNewChildName('');
    setNewBirthDate('');
    setShowProfNewModal(false);
  };

  const handleSignOut = () => {
    Alert.alert('Çıkış Yap', 'Hesabınızdan çıkmak istediğinizden emin misiniz?', [
      { text: 'İptal', style: 'cancel' },
      { text: 'Çıkış Yap', style: 'destructive', onPress: signOut },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* ── Close button (absolute, top-right) */}
      <TouchableOpacity onPress={handleClose} style={styles.closeBtn} activeOpacity={0.75}>
        <CloseIcon size={20} />
      </TouchableOpacity>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* ── Profile circles ── */}
        <View style={styles.profileSection}>
          <View style={styles.profileCirclesContainer}>

            {/* ProfNep — absolute left, slides on press */}
            {nepProfile && (
              <Animated.View style={[styles.profileNepWrap, { transform: [{ translateX: nepTx }] }]}>
                <ProfileCircle size={100} bgColor="#FCCDDC" onPress={handleProfNep}>
                  <Text style={[styles.profileInitial, { fontSize: 32 }]}>
                    {nepProfile.child_name.charAt(0).toUpperCase()}
                  </Text>
                </ProfileCircle>
                <Text style={styles.profileCircleName}>{nepProfile.child_name}</Text>
              </Animated.View>
            )}

            {/* ProfNew — absolute bottom-left of green circle, behind it (zIndex lower) */}
            <View style={styles.profileNewWrap}>
              <ProfileCircle size={60} bgColor="#FEC067" onPress={() => setShowProfNewModal(true)} shadowX={3} shadowY={4}>
                <PlusIcon size={20} />
              </ProfileCircle>
            </View>

            {/* ProfVen — only in-flow element so it's always horizontally centered */}
            <Animated.View style={[styles.profileCircleWrap, { transform: [{ translateX: venTx }] }]}>
              <ProfileCircle size={120} bgColor="#83EEA6" onPress={() => setShowProfVenModal(true)}>
                <View style={{ alignItems: 'center' }}>
                  <Text style={styles.profVenName}>
                    {activeProfile?.child_name ?? '—'}
                  </Text>
                  {activeProfile?.age != null && (
                    <Text style={styles.profVenAge}>{activeProfile.age} yaş</Text>
                  )}
                </View>
              </ProfileCircle>
            </Animated.View>

          </View>
        </View>

        {/* ── Language selection ── */}
        <View style={styles.langRow}>
          <LangButton
            label="türkçe"
            FlagComp={FlagTR}
            selected={selectedLang === 'tr'}
            onPress={() => setSelectedLang('tr')}
          />
          <LangButton
            label="english"
            FlagComp={FlagEN}
            selected={selectedLang === 'en'}
            onPress={() => setSelectedLang('en')}
          />
        </View>

        {/* ── Premium upgrade card ── */}
        <NeoCard bg="#83EEA6" style={styles.premiumCard} noShadow noBorder frontStyle={{ paddingVertical: 0, paddingHorizontal: 0, borderRadius: 40 }}>
          {/* Single container is the absolute-positioning context */}
          <View style={styles.premiumContainer}>
            {/* Texts */}
            <View style={styles.premiumBody}>
              <Text style={styles.premiumTitle}>Premium'a geç</Text>
              <Text style={styles.premiumSub}>Sınırsız hikaye &amp; özel özellikler</Text>
            </View>
            {/* Button pinned to bottom-left */}
            <View style={styles.upgradeBtnWrap}>
              <UpgradeButton label="ücretsiz deneyin" onPress={() => {}} />
            </View>
            {/* KakaFace absolute bottom-right — sibling of premiumBody so overflow:hidden on body can't clip it */}
            <View style={styles.premiumKakaWrap}>
              <KakaFace size={108} />
            </View>
          </View>
        </NeoCard>

        {/* ── Settings card 1: Hesap ── */}
        <Text style={styles.sectionLabel}>Ayarlar</Text>
        <NeoCard style={styles.settingsCard}>
          <SettingsRow label="Kişisel Detaylar" onPress={() => {}} showDivider />
          <SettingsRow label="Sesi Değiştir" onPress={() => {}} showDivider />
          <SettingsRow label="Günlük Hatırlatıcı" onPress={() => {}} showDivider />
          <SettingsRow label="Abonelik" onPress={() => {}} />
        </NeoCard>

        {/* ── Settings card 2: Destek ── */}
        <Text style={styles.sectionLabel}>Destek</Text>
        <NeoCard style={styles.settingsCard}>
          <SettingsRow label="İletişim" onPress={() => {}} showDivider />
          <SettingsRow label="Değerlendirin" onPress={() => {}} showDivider />
          <SettingsRow label="Bizi Takip Edin" onPress={() => {}} />
        </NeoCard>

        {/* ── Sign out ── */}
        <SignOutButton onPress={handleSignOut} />

        {/* ── KakaFace page footer ── */}
        <View style={styles.kakaBottomFace} pointerEvents="none">
          <KakaFace size={100} />
        </View>

      </ScrollView>

      {/* ══ ProfVen Modal — profile settings ══════════════════════════════════ */}
      <Modal
        visible={showProfVenModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowProfVenModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <TouchableOpacity onPress={() => setShowProfVenModal(false)} style={styles.modalCloseBtn}>
              <CloseIcon size={18} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Profil Ayarları</Text>

            {activeProfile && (
              <>
                <View style={styles.modalAvatarWrap}>
                  <View style={styles.modalAvatarShadow} />
                  <View style={styles.modalAvatar}>
                    <Text style={styles.modalAvatarText}>
                      {activeProfile.child_name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                </View>
                <Text style={styles.modalProfileName}>{activeProfile.child_name}</Text>
                {activeProfile.age != null && (
                  <Text style={styles.modalProfileAge}>{activeProfile.age} yaşında</Text>
                )}
              </>
            )}

            <TouchableOpacity style={styles.modalActionOuter} activeOpacity={0.88}>
              <View style={styles.modalActionShadow} />
              <View style={styles.modalActionFront}>
                <Text style={styles.modalActionText}>Profili Düzenle</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ══ ProfNew Modal — create profile ════════════════════════════════════ */}
      <Modal
        visible={showProfNewModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowProfNewModal(false)}
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalSheet}>
              <TouchableOpacity onPress={() => setShowProfNewModal(false)} style={styles.modalCloseBtn}>
                <CloseIcon size={18} />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Yeni Profil</Text>

              <Text style={styles.modalFieldLabel}>Çocuğun adı</Text>
              <ModalInput value={newChildName} onChangeText={setNewChildName} placeholder="Ada, Ali, ..." />

              <Text style={styles.modalFieldLabel}>Doğum tarihi</Text>
              <ModalInput value={newBirthDate} onChangeText={setNewBirthDate} placeholder="2020-06-15" />

              <TouchableOpacity onPress={handleCreateProfile} style={styles.modalCreateOuter} activeOpacity={0.88}>
                <View style={styles.modalCreateShadow} />
                <View style={styles.modalCreateFront}>
                  <Text style={styles.modalCreateText}>Oluştur</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F9FAFB' },

  scroll: { paddingBottom: 60 },

  closeBtn: {
    position: 'absolute',
    top: 56,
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
  profileCircleName: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 12,
    color: '#03594D',
    textAlign: 'center',
    marginTop: 7,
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

  // ── Neo card (shared)
  neoCardOuter: {
    paddingLeft: 5,
    paddingBottom: 5,
  },
  neoCardShadow: {
    position: 'absolute',
    top: 5,
    left: 0,
    right: 5,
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

  // ── Premium card
  premiumCard: {
    marginHorizontal: 24,
    marginBottom: 28,
  },
  premiumContainer: {
    height: 145,
    position: 'relative',
  },
  premiumBody: {
    paddingTop: 18,
    paddingLeft: 20,
  },
  premiumKakaWrap: {
    position: 'absolute',
    bottom: 0,
    right: 18,
  },
  premiumTitle: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 13,
    color: '#03594D',
    marginBottom: 4,
  },
  premiumSub: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 10,
    color: 'rgba(3,89,77,0.7)',
  },
  upgradeBtnWrap: {
    position: 'absolute',
    bottom: 16,
    left: 20,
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
  settingsRowLabel: {
    fontFamily: 'MontserratAlternates_600SemiBold',
    fontSize: 13,
    color: '#03594D',
  },
  settingsRowSub: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 11,
    color: 'rgba(3,89,77,0.5)',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(3,89,77,0.1)',
  },

  // ── Sign out
  signOutOuter: {
    width: '50%',
    alignSelf: 'center',
    marginTop: 4,
    marginBottom: 32,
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

  // ── Kaka footer
  kakaBottomFace: {
    alignSelf: 'flex-start',
    marginLeft: '12%',
    marginTop: 8,
    marginBottom: 32,
  },
  kakaLogoBox: {
    width: 110,
    height: 110,
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#03594D',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Modals shared
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(3,89,77,0.18)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    borderWidth: 1,
    borderColor: '#03594D',
    padding: 28,
    paddingBottom: 44,
    minHeight: 300,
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
  modalFieldLabel: {
    fontFamily: 'MontserratAlternates_700Bold',
    fontSize: 13,
    color: '#03594D',
    marginBottom: 8,
  },
  modalInputOuter: {
    marginBottom: 16,
    paddingLeft: 4,
    paddingBottom: 4,
  },
  modalInputShadow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 4,
    bottom: 0,
    borderRadius: 14,
    backgroundColor: '#03594D',
  },
  modalInputFront: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#03594D',
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 15,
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
    borderRadius: 18,
    backgroundColor: '#03594D',
  },
  modalCreateFront: {
    paddingVertical: 14,
    borderRadius: 18,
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
