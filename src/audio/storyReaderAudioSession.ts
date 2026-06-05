import { Audio } from 'expo-av';

/** Story reader: narration + mother tracks while screen is locked or app is backgrounded. */
export async function enableStoryReaderBackgroundPlayback(): Promise<void> {
  try {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
  } catch {
    /* noop */
  }
}

/** Release background session so other flows (e.g. SoundsScreen) are not affected. */
export async function releaseStoryReaderBackgroundPlayback(): Promise<void> {
  try {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
  } catch {
    /* noop */
  }
}
