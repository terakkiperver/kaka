import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Dimensions,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

const SCREEN_H = Dimensions.get('window').height;
/** TokenPurchase `TokenUsagePopup` ile aynı backdrop */
const OVERLAY_BG = 'rgba(3,89,77,0.25)';

export type BottomSheetModalProps = {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Alt sheet görünümü (arka plan, radius, padding, maxHeight, border, …) */
  sheetStyle?: StyleProp<ViewStyle>;
  /** Üst sürükleme çubuğu (varsayılan: açık, Token bilgi ile uyumlu) */
  showHandle?: boolean;
  /** Profil formu gibi klavye açılan içerik */
  keyboardAvoiding?: boolean;
  /**
   * true: aşağı kaydırarak kapatma sadece üst çubukta — sheet içi ScrollView ile çakışmaz.
   * false (varsayılan): tüm sheet’te sürükleme (eski davranış).
   */
  dragFromHandleOnly?: boolean;
  /** Tam ekran katman — backdrop’un ve sheet’in üstünde (örn. iç adım seçici). Şıt paddingsinden bağımsız dim. */
  fullscreenOverlay?: React.ReactNode;
};

/**
 * Ortak bottom sheet: `Modal` fade + `statusBarTranslucent`, backdrop dokunuşu,
 * sheet spring + aşağı kaydırarak kapatma (TokenPurchase bilgi modalı ile aynı davranış).
 */
export default function BottomSheetModal({
  visible,
  onClose,
  children,
  sheetStyle,
  showHandle = true,
  keyboardAvoiding = false,
  dragFromHandleOnly = false,
  fullscreenOverlay,
}: BottomSheetModalProps) {
  const { t } = useTranslation();
  const translateY = useRef(new Animated.Value(SCREEN_H)).current;
  const [keyboardInset, setKeyboardInset] = useState(0);

  useEffect(() => {
    if (!visible || !keyboardAvoiding) {
      setKeyboardInset(0);
      return;
    }
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const subShow = Keyboard.addListener(showEvent, (e) => {
      setKeyboardInset(e.endCoordinates?.height ?? 0);
    });
    const subHide = Keyboard.addListener(hideEvent, () => {
      setKeyboardInset(0);
    });
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, [visible, keyboardAvoiding]);

  useEffect(() => {
    if (visible) {
      translateY.setValue(SCREEN_H);
      Animated.spring(translateY, {
        toValue: 0,
        damping: 20,
        stiffness: 200,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(translateY, {
        toValue: SCREEN_H,
        duration: 220,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, translateY]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 5,
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) translateY.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 80 || g.vy > 0.5) {
          onClose();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            damping: 20,
            stiffness: 200,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  const sheetPanHandlers = dragFromHandleOnly ? {} : panResponder.panHandlers;
  const handlePanHandlers = dragFromHandleOnly && showHandle ? panResponder.panHandlers : {};

  /**
   * Arka plan = ayrı tam ekran Pressable (sadece sheet dışına basınca kapanır).
   * Sheet onun üstünde ikinci çocuk — içerideki ScrollView / butonlar kapanmayı tetiklemez.
   */
  const keyboardSheetLift =
    keyboardAvoiding && keyboardInset > 0 ? { marginBottom: keyboardInset } : null;

  const sheet = (
    <View style={styles.overlay}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('tokenPurchase.closeA11y')}
      />
      <Animated.View
        style={[
          styles.sheet,
          sheetStyle,
          keyboardSheetLift,
          { transform: [{ translateY }] },
        ]}
        {...sheetPanHandlers}
      >
        <View>
          {showHandle ? (
            <View style={styles.handleHit} {...handlePanHandlers}>
              <View style={styles.handle} />
            </View>
          ) : null}
          {children}
        </View>
      </Animated.View>
      {fullscreenOverlay != null ? (
        <View style={styles.fullscreenOverlaySlot} pointerEvents="box-none">
          {fullscreenOverlay}
        </View>
      ) : null}
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.flex}>{sheet}</View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: OVERLAY_BG,
  },
  sheet: {
    overflow: 'hidden',
    zIndex: 1,
    ...Platform.select({
      android: { elevation: 12 },
      default: {},
    }),
  },
  fullscreenOverlaySlot: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 2,
  },
  /** Sürükleme hedefi — dar çubuğa dokunması kolay olsun */
  handleHit: {
    alignSelf: 'center',
    paddingVertical: 0,
    paddingHorizontal: 24,
    marginTop: 0,
    marginBottom: 2,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(3,89,77,0.25)',
    alignSelf: 'center',
  },
});
