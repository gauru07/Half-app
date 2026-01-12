/**
 * Access State Data Model
 * Mandatory structure for access control
 */

export interface AccessState {
  username: string;
  userId: string;
  startDateUTC: string; // ISO 8601 format
  expiryDateUTC: string; // ISO 8601 format
  lastActiveDeviceId: string;
  // isExpired is derived, NOT stored
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface FirebaseAuthResponse {
  userId: string;
  startDateUTC: string;
  expiryDateUTC: string;
  lastActiveDeviceId: string;
}

export type AccessLevel = 'full' | 'readonly' | 'blocked';
