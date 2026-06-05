import { create } from 'zustand';
import { Platform } from 'react-native';
import Purchases, {
  PurchasesPackage,
  CustomerInfo,
  LOG_LEVEL,
  PurchasesStoreProduct,
  PACKAGE_TYPE,
  type PurchasesError,
} from 'react-native-purchases';
import { useAuthStore } from './authStore';
import { useTokenStore } from './tokenStore';

const REVENUCAT_API_KEY_IOS = process.env.EXPO_PUBLIC_REVENUECAT_API_KEY_IOS ?? '';
const REVENUCAT_API_KEY_ANDROID = process.env.EXPO_PUBLIC_REVENUECAT_API_KEY_ANDROID ?? '';
const REVENUCAT_DEV_FALLBACK_API_KEY =
  process.env.EXPO_PUBLIC_REVENUECAT_API_KEY ?? 'test_JmMMiJfKyfbNCbrXVlSEVgcRuwO';

export const REVENUCAT_CREDITS_ENTITLEMENT_ID = 'credits';
const REVENUCAT_PREMIUM_ENTITLEMENT_ID = 'premium';

export const CREDIT_PRODUCTS_TO_TOKEN_AMOUNT = {
  venipack_30: 30,
  venipack_80: 80,
  venipack_200: 200,
} as const;

export type CreditProductId = keyof typeof CREDIT_PRODUCTS_TO_TOKEN_AMOUNT;

export const CREDIT_PRODUCT_IDS = Object.keys(
  CREDIT_PRODUCTS_TO_TOKEN_AMOUNT,
) as CreditProductId[];

interface SubscriptionState {
  isPremium: boolean;
  hasCreditsEntitlement: boolean;
  customerInfo: CustomerInfo | null;
  packages: PurchasesPackage[];
  creditProducts: PurchasesStoreProduct[];
  loading: boolean;
  error: string | null;

  initialize: () => Promise<void>;
  fetchOfferings: () => Promise<void>;
  refreshCreditProducts: () => Promise<void>;
  purchasePackage: (pkg: PurchasesPackage) => Promise<boolean>;
  purchaseCreditProductById: (
    productId: CreditProductId,
  ) => Promise<{ ok: boolean; errorMessage?: string }>;
  restorePurchases: () => Promise<{
    ok: boolean;
    isPremium: boolean;
    errorMessage?: string;
  }>;
  checkEntitlements: () => Promise<void>;
  presentCustomerCenter: () => Promise<void>;
  syncRevenueCatIdentity: () => Promise<void>;
}

/** StoreKit / Play Billing — RevenueCat RN SDK does not support web (`getProductInfo` etc.). */
export function isNativeStorePurchasesSupported(): boolean {
  return Platform.OS === 'ios' || Platform.OS === 'android';
}

function getRevenueCatApiKey(): string {
  if (Platform.OS === 'ios') {
    if (REVENUCAT_API_KEY_IOS) return REVENUCAT_API_KEY_IOS;
    if (__DEV__) return REVENUCAT_DEV_FALLBACK_API_KEY;
    return '';
  }
  if (Platform.OS === 'android') {
    if (REVENUCAT_API_KEY_ANDROID) return REVENUCAT_API_KEY_ANDROID;
    if (__DEV__) return REVENUCAT_DEV_FALLBACK_API_KEY;
    return '';
  }
  return __DEV__ ? REVENUCAT_DEV_FALLBACK_API_KEY : '';
}

export function creditProductIdForTokenAmount(tokens: number): CreditProductId | null {
  const entry = CREDIT_PRODUCT_IDS.find(
    (id) => CREDIT_PRODUCTS_TO_TOKEN_AMOUNT[id] === tokens,
  );
  return entry ?? null;
}

export function storeProductForCreditId(
  productId: CreditProductId,
  products: PurchasesStoreProduct[],
): PurchasesStoreProduct | undefined {
  return products.find((p) => p.identifier === productId);
}

export function findSubscriptionPackage(
  packages: PurchasesPackage[],
  billing: 'monthly' | 'yearly',
): PurchasesPackage | undefined {
  const wantAnnual = billing === 'yearly';
  return (
    packages.find((p) =>
      wantAnnual
        ? p.packageType === PACKAGE_TYPE.ANNUAL ||
          /year|annual/i.test(p.identifier)
        : p.packageType === PACKAGE_TYPE.MONTHLY || /month/i.test(p.identifier),
    ) ?? packages[0]
  );
}

function extractPremiumStatus(info: CustomerInfo): boolean {
  return info.entitlements.active[REVENUCAT_PREMIUM_ENTITLEMENT_ID] !== undefined;
}

function extractCreditsEntitlementStatus(info: CustomerInfo): boolean {
  return info.entitlements.active[REVENUCAT_CREDITS_ENTITLEMENT_ID] !== undefined;
}

function syncFlagsFromCustomerInfo(set: (partial: Partial<SubscriptionState>) => void, info: CustomerInfo) {
  set({
    customerInfo: info,
    isPremium: extractPremiumStatus(info),
    hasCreditsEntitlement: extractCreditsEntitlementStatus(info),
  });
}

export const useSubscriptionStore = create<SubscriptionState>((set, get) => ({
  isPremium: false,
  hasCreditsEntitlement: false,
  customerInfo: null,
  packages: [],
  creditProducts: [],
  loading: false,
  error: null,

  initialize: async () => {
    if (!isNativeStorePurchasesSupported()) {
      if (__DEV__) console.log('[RevenueCat] Skipping init on', Platform.OS);
      return;
    }
    const apiKey = getRevenueCatApiKey();
    if (!apiKey) {
      if (__DEV__) console.log('[RevenueCat] No API key, skipping init');
      set({
        error:
          'In-app purchases are not configured. Set EXPO_PUBLIC_REVENUECAT_API_KEY_IOS for release builds.',
      });
      return;
    }

    if (__DEV__) Purchases.setLogLevel(LOG_LEVEL.DEBUG);

    try {
      await Purchases.configure({ apiKey });

      Purchases.addCustomerInfoUpdateListener((info) => {
        syncFlagsFromCustomerInfo(set, info);
      });

      await get().syncRevenueCatIdentity();
      await Promise.all([get().checkEntitlements(), get().fetchOfferings(), get().refreshCreditProducts()]);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'RevenueCat initialization failed';
      set({ error: message });
    }
  },

  refreshCreditProducts: async () => {
    if (!isNativeStorePurchasesSupported()) return;
    try {
      const creditProducts = await Purchases.getProducts(CREDIT_PRODUCT_IDS);
      set({ creditProducts });
    } catch {
      // non-critical — UI falls back to locale placeholder prices
    }
  },

  syncRevenueCatIdentity: async () => {
    if (!isNativeStorePurchasesSupported()) return;
    const { user, loading: authLoading } = useAuthStore.getState();
    if (authLoading) return;
    try {
      if (user?.id) {
        await Purchases.logIn(user.id);
        return;
      }
      const isAnonymous = await Purchases.isAnonymous();
      if (!isAnonymous) {
        await Purchases.logOut();
      }
    } catch {
      // identity sync is best-effort
    }
  },

  fetchOfferings: async () => {
    if (!isNativeStorePurchasesSupported()) {
      set({ loading: false, packages: [] });
      return;
    }
    set({ loading: true, error: null });
    try {
      const offerings = await Purchases.getOfferings();
      const current = offerings.current;
      set({
        packages: current?.availablePackages ?? [],
        loading: false,
      });
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Failed to fetch offerings';
      set({ error: message, loading: false });
    }
  },

  purchasePackage: async (pkg) => {
    if (!isNativeStorePurchasesSupported()) {
      set({ loading: false });
      return false;
    }
    set({ loading: true, error: null });
    try {
      const { customerInfo } = await Purchases.purchasePackage(pkg);
      syncFlagsFromCustomerInfo(set, customerInfo);
      set({ loading: false });
      return extractPremiumStatus(customerInfo);
    } catch (e: unknown) {
      const userCancelled =
        (e as PurchasesError)?.userCancelled === true ||
        (e as PurchasesError)?.code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;
      if (!userCancelled) {
        const message = e instanceof Error ? e.message : 'Purchase failed';
        set({ error: message, loading: false });
      } else {
        set({ loading: false });
      }
      return false;
    }
  },

  purchaseCreditProductById: async (productId) => {
    if (!isNativeStorePurchasesSupported()) {
      set({ loading: false });
      return { ok: false, errorMessage: 'WEB_IAP_UNSUPPORTED' };
    }
    set({ loading: true, error: null });
    const formatRcErr = (e: unknown): string => {
      const pe = e as Partial<PurchasesError>;
      const parts = [pe.message, pe.underlyingErrorMessage].filter(
        (x): x is string => typeof x === 'string' && x.trim().length > 0,
      );
      const joined = [...new Set(parts)].join(' — ');
      if (joined) return joined;
      return e instanceof Error ? e.message : String(e);
    };
    try {
      const credits = CREDIT_PRODUCTS_TO_TOKEN_AMOUNT[productId];
      if (!credits) {
        const msg = 'Unknown credit product';
        set({ loading: false, error: msg });
        return { ok: false, errorMessage: msg };
      }
      const products =
        get().creditProducts.length > 0
          ? get().creditProducts
          : await Purchases.getProducts([productId]);
      const target = products.find((p) => p.identifier === productId);
      if (!target) {
        const msg =
          `Store ürünü bulunamadı: ${productId}. App Store Connect / Play Console’da aynı ID ile ürün oluşturun ve RevenueCat’e bağlayın.`;
        set({ loading: false, error: msg });
        return { ok: false, errorMessage: msg };
      }
      const { customerInfo } = await Purchases.purchaseStoreProduct(target);
      syncFlagsFromCustomerInfo(set, customerInfo);
      await useTokenStore.getState().addTokens(credits);
      set({ loading: false });
      return { ok: true };
    } catch (e: unknown) {
      const userCancelled =
        (e as PurchasesError)?.userCancelled === true ||
        (e as PurchasesError)?.code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;
      if (!userCancelled) {
        const msg = formatRcErr(e);
        set({ error: msg, loading: false });
        return { ok: false, errorMessage: msg };
      }
      set({ loading: false });
      return { ok: false };
    }
  },

  restorePurchases: async () => {
    if (!isNativeStorePurchasesSupported()) {
      return { ok: false, isPremium: false, errorMessage: 'WEB_IAP_UNSUPPORTED' };
    }
    set({ loading: true, error: null });
    try {
      const info = await Purchases.restorePurchases();
      syncFlagsFromCustomerInfo(set, info);
      set({ loading: false });
      return { ok: true, isPremium: extractPremiumStatus(info) };
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Restore failed';
      set({ error: message, loading: false });
      return { ok: false, isPremium: false, errorMessage: message };
    }
  },

  checkEntitlements: async () => {
    if (!isNativeStorePurchasesSupported()) return;
    try {
      const info = await Purchases.getCustomerInfo();
      syncFlagsFromCustomerInfo(set, info);
    } catch {
      // non-critical
    }
  },

  presentCustomerCenter: async () => {
    if (!isNativeStorePurchasesSupported()) return;
    const { default: RevenueCatUI } = await import('react-native-purchases-ui');
    await RevenueCatUI.presentCustomerCenter();
  },
}));
