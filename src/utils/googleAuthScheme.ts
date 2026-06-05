/** Google iOS OAuth client ID → reversed URL scheme (Info.plist / OAuth redirect). */
export function googleIosUrlScheme(iosClientId: string): string | null {
  const id = iosClientId.trim();
  if (!id) return null;
  const suffix = '.apps.googleusercontent.com';
  if (!id.endsWith(suffix)) return null;
  const clientPart = id.slice(0, -suffix.length);
  if (!clientPart) return null;
  return `com.googleusercontent.apps.${clientPart}`;
}
