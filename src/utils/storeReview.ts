/**
 * In-app review via expo-store-review when the native module is linked.
 * Falls back silently if the dev client was not rebuilt after adding the package.
 */
export async function requestInAppReviewIfAvailable(): Promise<boolean> {
  try {
    const StoreReview = await import('expo-store-review');
    if (await StoreReview.isAvailableAsync()) {
      await StoreReview.requestReview();
      return true;
    }
  } catch (e) {
    if (__DEV__) {
      console.warn(
        '[storeReview] Native module unavailable — run `npm run ios` (or android) to link expo-store-review.',
        e
      );
    }
  }
  return false;
}
