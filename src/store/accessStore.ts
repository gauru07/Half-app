/**
 * Access State Management
 * Manages user authentication and access control
 */

import { create } from 'zustand';
import type { AccessState, AccessLevel } from '../types/access';
import { getDeviceId } from '../utils/deviceId';
import { saveAccessState, loadAccessState, clearAccessState, isAccessExpired } from '../utils/accessStorage';
import { authenticateUser, updateDeviceId } from '../services/firebaseAuth';

interface AccessStore {
  accessState: AccessState | null;
  accessLevel: AccessLevel;
  isLoading: boolean;
  error: string | null;
  multiDeviceWarning: boolean;
  pendingLoginData: { username: string; password: string } | null;
  
  // Actions
  initialize: () => void;
  login: (username: string, password: string, forceDeviceCheck?: boolean) => Promise<boolean>;
  confirmMultiDevice: () => Promise<boolean>;
  cancelMultiDevice: () => void;
  logout: () => void;
  checkAccess: () => void;
}

export const useAccessStore = create<AccessStore>()((set, get) => {
  // Initialize access state from local storage
  const initialize = () => {
    const savedAccess = loadAccessState();
    if (savedAccess) {
      // Re-check expiry (derived, not stored)
      const expired = isAccessExpired(savedAccess.expiryDateUTC);
      
      // Determine access level
      let accessLevel: AccessLevel = 'full';
      if (expired) {
        accessLevel = 'readonly';
      }
      
      set({
        accessState: savedAccess,
        accessLevel,
      });
    } else {
      set({
        accessState: null,
        accessLevel: 'blocked',
      });
    }
  };

  return {
    accessState: null,
    accessLevel: 'blocked',
    isLoading: false,
    error: null,
    multiDeviceWarning: false,
    pendingLoginData: null,

    initialize,

    login: async (username: string, password: string, forceDeviceCheck: boolean = false) => {
      set({ isLoading: true, error: null });

      try {
        // Validate inputs
        const trimmedUsername = username.trim();
        if (!trimmedUsername || !password.trim()) {
          set({
            isLoading: false,
            error: 'Username and password are required',
          });
          return false;
        }

        // Authenticate with Firebase
        const authResponse = await authenticateUser({
          username: trimmedUsername,
          password: password.trim(),
        });

        if (!authResponse.success || !authResponse.data) {
          set({
            isLoading: false,
            error: authResponse.error || 'Authentication failed',
          });
          return false;
        }

        const userData = authResponse.data;
        const currentDeviceId = getDeviceId();

        // Multi-device safety check
        const isDifferentDevice = !forceDeviceCheck &&
                                  userData.lastActiveDeviceId &&
                                  userData.lastActiveDeviceId !== currentDeviceId &&
                                  userData.lastActiveDeviceId !== '';

        if (isDifferentDevice) {
          // Show multi-device warning
          set({
            isLoading: false,
            multiDeviceWarning: true,
            pendingLoginData: { username: trimmedUsername, password: password.trim() },
            error: null,
          });
          return false; // Will be handled by confirmMultiDevice
        }

        // Create access state
        const accessState: AccessState = {
          username: trimmedUsername,
          userId: userData.userId,
          startDateUTC: userData.startDateUTC,
          expiryDateUTC: userData.expiryDateUTC,
          lastActiveDeviceId: currentDeviceId,
        };

        // Calculate expiry (derived, not stored)
        const expired = isAccessExpired(accessState.expiryDateUTC);

        // Save to local storage
        saveAccessState(accessState);

        // Update device ID on Firebase
        await updateDeviceId(userData.userId, currentDeviceId);

        // Determine access level
        let accessLevel: AccessLevel = 'full';
        if (expired) {
          accessLevel = 'readonly';
        }

        set({
          accessState,
          accessLevel,
          isLoading: false,
          error: null,
          multiDeviceWarning: false,
          pendingLoginData: null,
        });

        return true;
      } catch (error: any) {
        set({
          isLoading: false,
          error: error.message || 'Login failed. Please try again.',
        });
        return false;
      }
    },

    confirmMultiDevice: async () => {
      const { pendingLoginData } = get();
      if (!pendingLoginData) {
        return false;
      }

      // Retry login with forceDeviceCheck flag
      const success = await get().login(
        pendingLoginData.username,
        pendingLoginData.password,
        true // Force device check bypass
      );

      if (success) {
        set({
          multiDeviceWarning: false,
          pendingLoginData: null,
        });
      }

      return success;
    },

    cancelMultiDevice: () => {
      set({
        multiDeviceWarning: false,
        pendingLoginData: null,
        error: null,
      });
    },

    logout: () => {
      clearAccessState();
      set({
        accessState: null,
        accessLevel: 'blocked',
        error: null,
        multiDeviceWarning: false,
        pendingLoginData: null,
      });
    },

    checkAccess: () => {
      const { accessState } = get();
      if (!accessState) {
        set({ accessLevel: 'blocked' });
        return;
      }

      // Re-check expiry (derived, not stored)
      const expired = isAccessExpired(accessState.expiryDateUTC);
      
      if (expired) {
        set({ accessLevel: 'readonly' });
      } else {
        set({ accessLevel: 'full' });
      }
    },
  };
});
