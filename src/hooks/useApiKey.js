/**
 * @file useApiKey.js
 * @description Resolves the NVIDIA NIM API key from the build environment or
 * from browser storage, and exposes save/clear controls.
 */

import { useCallback, useState } from 'react'
import { EXPLORE_KEY, TRIAL_KEY, isExploreKey, isTrialKey } from '../lib/gateway'

const STORAGE_KEY = 'nim_api_key'

/**
 * Reads the key once, synchronously, so the app never flashes the key modal to
 * someone who already has a key. Environment wins over stored keys: a key baked
 * in at build time is a deliberate deployment choice.
 *
 * The trial sentinel is stored the same way a real key is, so choosing the
 * trial survives a reload just as pasting a key does.
 *
 * @returns {{key: string, fromEnv: boolean}} Resolved key state.
 */
function readInitialKey() {
  const envKey = import.meta.env.VITE_NVIDIA_API_KEY
  if (envKey) return { key: envKey, fromEnv: true }

  // No key is a normal way in, not a wall: the catalog is public, so the map
  // opens straight away and a key is asked for only when a model has to run.
  try {
    return { key: localStorage.getItem(STORAGE_KEY) || EXPLORE_KEY, fromEnv: false }
  } catch {
    return { key: EXPLORE_KEY, fromEnv: false }
  }
}

/**
 * Manages the active API key for the session.
 *
 * @returns {{
 *   apiKey: string,
 *   isReady: boolean,
 *   isFromEnv: boolean,
 *   isTrial: boolean,
 *   isExplore: boolean,
 *   saveKey: (key: string) => void,
 *   startTrial: () => void,
 *   clearKey: () => void
 * }} Key state and controls. `isExplore` means no key is connected.
 */
export function useApiKey() {
  const [{ key, fromEnv }, setKeyState] = useState(readInitialKey)

  const saveKey = useCallback((newKey) => {
    try {
      localStorage.setItem(STORAGE_KEY, newKey)
    } catch {
      // Key still works for this session, it just will not survive a reload.
    }
    setKeyState({ key: newKey, fromEnv: false })
  }, [])

  /**
   * Switches to the shared trial key. Nothing secret is stored: the sentinel is
   * a routing marker, and the real key stays on the server.
   */
  const startTrial = useCallback(() => saveKey(TRIAL_KEY), [saveKey])

  const clearKey = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Nothing stored to remove.
    }
    setKeyState({ key: EXPLORE_KEY, fromEnv: false })
  }, [])

  return {
    apiKey: key,
    isReady: Boolean(key),
    isFromEnv: fromEnv,
    isTrial: isTrialKey(key),
    isExplore: isExploreKey(key),
    saveKey,
    startTrial,
    clearKey,
  }
}
