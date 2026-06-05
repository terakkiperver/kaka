import axios from 'axios';
import { environment } from '../config/environment';
import {
  CreateProfileRequest,
  Profile,
  Story,
  StoryGenerationRequest,
  SubscriptionStatus,
} from '../types';

const api = axios.create({
  baseURL: environment.api.baseUrl,
  timeout: environment.api.timeout,
  headers: { 'Content-Type': 'application/json' },
});

if (__DEV__) {
  // Confirms which host Metro inlined from EXPO_PUBLIC_API_URL (restart Metro after .env changes).
  console.log('[api] baseURL =', environment.api.baseUrl);
}

const storyGenerateTimeout = environment.api.storyGenerateTimeoutMs;

// Inject JWT from Zustand auth store on every request.
// Reads in-memory state — no AsyncStorage round-trip.
api.interceptors.request.use((config) => {
  // Lazy import to avoid circular dependency at module init time
  const { useAuthStore } = require('../store/authStore');
  const token: string | undefined = useAuthStore.getState().session?.access_token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ─── Auth ────────────────────────────────────────────────────────────────────
export const authApi = {
  me: () =>
    api.get<{ user_id: string; email: string; subscription_tier: string }>('/auth/me'),
};

// ─── Profiles ────────────────────────────────────────────────────────────────
export const profilesApi = {
  list: () => api.get<{ profiles: Profile[] }>('/profiles'),
  create: (data: CreateProfileRequest) => api.post<Profile>('/profiles', data),
  update: (id: string, data: Partial<CreateProfileRequest>, passcode: string) =>
    api.put<Profile>(`/profiles/${id}`, data, {
      headers: { 'X-Passcode': passcode },
    }),
  delete: (id: string, passcode: string) =>
    api.delete(`/profiles/${id}`, { headers: { 'X-Passcode': passcode } }),
};

// ─── Stories ─────────────────────────────────────────────────────────────────
export const storiesApi = {
  generate: (data: StoryGenerationRequest) =>
    api.post<{
      story_id: string;
      story_text: string;
      title?: string;
      preference_snapshot?: Story['preference_snapshot'];
      cover_image_url: string | null;
      audio_url?: string | null;
      audio_timeline?: { text: string; startMs: number; endMs: number; index: number }[] | null;
      audio_duration_ms?: number | null;
      created_at: string;
      media_status?: Story['media_status'];
      audio_skipped?: boolean;
    }>('/stories/generate', data, { timeout: storyGenerateTimeout }),

  list: (params?: {
    profile_id?: string;
    is_favorite?: boolean;
    limit?: number;
    offset?: number;
  }) =>
    api.get<{ stories: Story[]; total: number; limit: number; offset: number }>(
      '/stories',
      { params }
    ),

  get: (id: string) => api.get<Story>(`/stories/${id}`),

  delete: (id: string, passcode: string) =>
    api.delete(`/stories/${id}`, { headers: { 'X-Passcode': passcode } }),

  favorite: (id: string) => api.post(`/stories/${id}/favorite`),

  shareLink: (id: string, passcode: string) =>
    api.get<{ share_link: string; expires_at: string }>(
      `/stories/${id}/share-link`,
      { headers: { 'X-Passcode': passcode } }
    ),
};

// ─── Subscriptions ───────────────────────────────────────────────────────────
export const subscriptionsApi = {
  status: () => api.get<SubscriptionStatus>('/subscriptions/status'),
  checkout: (tier: 'premium', billing_period: 'monthly' | 'yearly') =>
    api.post<{ checkout_url: string; payment_id: string }>('/subscriptions/checkout', {
      tier,
      billing_period,
    }),
};

export default api;
