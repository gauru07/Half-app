/**
 * Access State Local Storage Management
 * Handles storing and retrieving access state
 */

import type { AccessState } from '../types/access';

const ACCESS_STATE_KEY = 'creasecast_accessState';
const LAST_LOGIN_KEY = 'creasecast_lastLoginUTC';

/**
 * Calculate if access is expired
 * Uses UTC comparison only
 */
export function isAccessExpired(expiryDateUTC: string): boolean {
  const currentDateUTC = new Date();
  const expiryDate = new Date(expiryDateUTC);
  return currentDateUTC > expiryDate;
}

/**
 * Save access state to local storage
 */
export function saveAccessState(accessState: AccessState): void {
  try {
    const serialized = JSON.stringify(accessState);
    localStorage.setItem(ACCESS_STATE_KEY, serialized);
    localStorage.setItem(LAST_LOGIN_KEY, new Date().toISOString());
  } catch (error) {
    console.error('Failed to save access state:', error);
    throw new Error('Failed to save access state');
  }
}

/**
 * Load access state from local storage
 * Returns null if not found or corrupted
 */
export function loadAccessState(): AccessState | null {
  try {
    const serialized = localStorage.getItem(ACCESS_STATE_KEY);
    if (!serialized) {
      return null;
    }
    
    const accessState: AccessState = JSON.parse(serialized);
    
    // Validate access state structure
    if (!isValidAccessState(accessState)) {
      clearAccessState();
      return null;
    }
    
    return accessState;
  } catch (error) {
    console.error('Failed to load access state:', error);
    clearAccessState();
    return null;
  }
}

/**
 * Clear access state from local storage
 */
export function clearAccessState(): void {
  localStorage.removeItem(ACCESS_STATE_KEY);
  localStorage.removeItem(LAST_LOGIN_KEY);
}

/**
 * Get last login timestamp
 */
export function getLastLoginUTC(): string | null {
  return localStorage.getItem(LAST_LOGIN_KEY);
}

/**
 * Validate access state structure
 */
function isValidAccessState(state: any): state is AccessState {
  return (
    typeof state === 'object' &&
    state !== null &&
    typeof state.username === 'string' &&
    typeof state.userId === 'string' &&
    typeof state.startDateUTC === 'string' &&
    typeof state.expiryDateUTC === 'string' &&
    typeof state.lastActiveDeviceId === 'string' &&
    !state.isExpired // isExpired should never be stored
  );
}
