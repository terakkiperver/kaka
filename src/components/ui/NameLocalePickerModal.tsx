import React from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { borderRadius, colors, spacing } from '../../config/designSystem';
import type { NameLocale } from '../../types';
import SettingsLangPillButton, {
  FlagDE,
  FlagEN,
  FlagES,
  FlagTR,
} from './SettingsLangPillButton';

type Props = {
  visible: boolean;
  value: NameLocale;
  onClose: () => void;
  onSelect: (locale: NameLocale) => void;
};

export default function NameLocalePickerModal({
  visible,
  value,
  onClose,
  onSelect,
}: Props) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const cardMax = Math.min(360, width - 40);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose} accessibilityRole="button">
        <Pressable
          style={[styles.cardOuter, { maxWidth: cardMax }]}
          onPress={(e) => e.stopPropagation()}
          accessibilityViewIsModal
        >
          <View style={styles.cardFront}>
            <Text style={styles.title}>{t('profile.nameLocaleLabel')}</Text>

            <View style={styles.row}>
              <SettingsLangPillButton
                label={t('profile.nameLocaleTr')}
                FlagComp={FlagTR}
                selected={value === 'tr'}
                onPress={() => onSelect('tr')}
              />
              <SettingsLangPillButton
                label={t('profile.nameLocaleEn')}
                FlagComp={FlagEN}
                selected={value === 'en'}
                onPress={() => onSelect('en')}
              />
            </View>

            <View style={styles.row}>
              <SettingsLangPillButton
                label={t('profile.nameLocaleDe')}
                FlagComp={FlagDE}
                selected={value === 'de'}
                onPress={() => onSelect('de')}
              />
              <SettingsLangPillButton
                label={t('profile.nameLocaleEs')}
                FlagComp={FlagES}
                selected={value === 'es'}
                onPress={() => onSelect('es')}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(3,89,77,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  cardOuter: {
    width: '100%',
    alignSelf: 'center',
  },
  cardFront: {
    backgroundColor: colors.gray50,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  title: {
    fontFamily: 'MontserratAlternates_400Regular',
    fontSize: 20,
    color: '#03594D',
    marginBottom: 14,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 10,
  },
});

