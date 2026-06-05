/**
 * Google iOS OAuth client ID → reversed URL scheme for Info.plist / deep link return.
 * @see https://developers.google.com/identity/sign-in/ios/start-integrating
 */
function googleIosUrlScheme(iosClientId) {
  const id = String(iosClientId || '').trim();
  if (!id) return null;
  const suffix = '.apps.googleusercontent.com';
  if (!id.endsWith(suffix)) return null;
  const clientPart = id.slice(0, -suffix.length);
  if (!clientPart) return null;
  return `com.googleusercontent.apps.${clientPart}`;
}

function collectIosUrlSchemes({ scheme, iosClientId }) {
  const schemes = new Set();
  if (scheme) schemes.add(scheme);
  schemes.add('exp+kaka');
  schemes.add('app.kaka.mobile');
  const googleScheme = googleIosUrlScheme(iosClientId);
  if (googleScheme) schemes.add(googleScheme);
  return [...schemes];
}

module.exports = { googleIosUrlScheme, collectIosUrlSchemes };
