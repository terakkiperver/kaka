import { create } from 'zustand';
import { tokenApi } from '../lib/supabaseApi';

const DEFAULT_BALANCE = 2;
/** __DEV__ only: keep simulator accounts topped up for story/voice testing. */
const DEV_SIMULATOR_TOKEN_TARGET = 50;

interface TokenState {
  tokenBalance: number;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  addTokens: (amount: number) => Promise<void>;
  /** Subtract tokens via Supabase RPC. Returns false if insufficient. */
  spendTokens: (amount: number) => Promise<boolean>;
}

export const useTokenStore = create<TokenState>((set, get) => ({
  tokenBalance: DEFAULT_BALANCE,
  hydrated: false,

  hydrate: async () => {
    try {
      let balance = await tokenApi.getBalance();
      // #region agent log
      fetch('http://127.0.0.1:7615/ingest/afc1d6ae-103a-4e1d-b040-a0ff00959ed5',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'a339a3'},body:JSON.stringify({sessionId:'a339a3',location:'tokenStore.ts:hydrate:apiBalance',message:'API balance fetched',data:{balance,defaultBalance:DEFAULT_BALANCE,isDev:__DEV__,devTarget:DEV_SIMULATOR_TOKEN_TARGET},timestamp:Date.now(),hypothesisId:'H1-H4'})}).catch(()=>{});
      // #endregion
      let devTopUpApplied = false;
      if (__DEV__ && balance < DEV_SIMULATOR_TOKEN_TARGET) {
        await tokenApi.addTokens(DEV_SIMULATOR_TOKEN_TARGET - balance);
        balance = await tokenApi.getBalance();
        devTopUpApplied = true;
      }
      // #region agent log
      fetch('http://127.0.0.1:7615/ingest/afc1d6ae-103a-4e1d-b040-a0ff00959ed5',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'a339a3'},body:JSON.stringify({sessionId:'a339a3',location:'tokenStore.ts:hydrate:final',message:'Token hydrate complete',data:{finalBalance:balance,devTopUpApplied,defaultBalance:DEFAULT_BALANCE},timestamp:Date.now(),hypothesisId:'H3'})}).catch(()=>{});
      // #endregion
      set({ tokenBalance: balance, hydrated: true });
    } catch (err) {
      // #region agent log
      fetch('http://127.0.0.1:7615/ingest/afc1d6ae-103a-4e1d-b040-a0ff00959ed5',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'a339a3'},body:JSON.stringify({sessionId:'a339a3',location:'tokenStore.ts:hydrate:error',message:'Token hydrate failed, using default',data:{fallbackBalance:DEFAULT_BALANCE,error:String(err)},timestamp:Date.now(),hypothesisId:'H4'})}).catch(()=>{});
      // #endregion
      set({ tokenBalance: DEFAULT_BALANCE, hydrated: true });
    }
  },

  addTokens: async (amount: number) => {
    const delta = Math.max(0, Math.floor(amount));
    if (delta === 0) return;
    try {
      await tokenApi.addTokens(delta);
      const balance = await tokenApi.getBalance();
      set({ tokenBalance: balance });
    } catch {
      // Optimistic local update if RPC fails
      set((state) => ({ tokenBalance: state.tokenBalance + delta }));
    }
  },

  spendTokens: async (amount: number) => {
    const cost = Math.max(0, Math.floor(amount));
    if (cost === 0) return true;
    if (get().tokenBalance < cost) return false;
    try {
      const success = await tokenApi.spend(cost);
      if (success) {
        const balance = await tokenApi.getBalance();
        set({ tokenBalance: balance });
      }
      return success;
    } catch {
      return false;
    }
  },
}));
