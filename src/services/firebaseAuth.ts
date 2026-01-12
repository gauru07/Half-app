/**
 * Firebase Authentication Service
 * Handles authentication and user data retrieval
 */

import type { LoginCredentials, FirebaseAuthResponse } from '../types/access';

interface AuthResult {
  success: boolean;
  data?: FirebaseAuthResponse;
  error?: string;
}

/**
 * Authenticate user with Firebase
 * Returns user access data on success
 */
export async function authenticateUser(credentials: LoginCredentials): Promise<AuthResult> {
  try {
    // Validate inputs
    if (!credentials.username || !credentials.password) {
      return {
        success: false,
        error: 'Username and password are required',
      };
    }

    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 500));

    // TODO: Replace with actual Firebase authentication
    // const auth = getAuth();
    // const userCredential = await signInWithEmailAndPassword(
    //   auth,
    //   credentials.username.toLowerCase().trim() + '@creasecast.com',
    //   credentials.password
    // );
    // 
    // const db = getFirestore();
    // const userDoc = await getDoc(doc(db, 'users', userCredential.user.uid));
    // const userData = userDoc.data() as FirebaseAuthResponse;

    // Mock authentication for development
    // Accept multiple test accounts
    const username = credentials.username.toLowerCase().trim();
    const password = credentials.password.trim();
    
    const validCredentials = [
      { user: 'demo', pass: 'demo123' },
      { user: 'test', pass: 'test123' },
      { user: 'admin', pass: 'admin123' },
      { user: 'user', pass: 'user123' },
    ];

    const isValid = validCredentials.some(
      cred => cred.user === username && cred.pass === password
    );

    if (isValid) {
      // Mock successful authentication
      const mockUserData: FirebaseAuthResponse = {
        userId: `user_${username}_${Date.now()}`,
        startDateUTC: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days ago
        expiryDateUTC: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days from now
        lastActiveDeviceId: '', // Will be set by device check
      };

      return {
        success: true,
        data: mockUserData,
      };
    }

    // Invalid credentials
    return {
      success: false,
      error: 'Invalid username or password',
    };
  } catch (error: any) {
    // Handle network errors, timeouts, etc.
    if (error.code === 'auth/network-request-failed' || error.message?.includes('network')) {
      return {
        success: false,
        error: 'Network error. Please check your internet connection and try again.',
      };
    }

    if (error.code === 'auth/timeout' || error.message?.includes('timeout')) {
      return {
        success: false,
        error: 'Request timed out. Please try again.',
      };
    }

    return {
      success: false,
      error: error.message || 'Authentication failed. Please try again.',
    };
  }
}

/**
 * Update last active device ID on Firebase
 * Called after multi-device confirmation
 */
export async function updateDeviceId(_userId: string, _deviceId: string): Promise<boolean> {
  try {
    // TODO: Replace with actual Firestore update
    // const db = getFirestore();
    // await updateDoc(doc(db, 'users', userId), {
    //   lastActiveDeviceId: deviceId,
    // });

    // Mock implementation
    await new Promise(resolve => setTimeout(resolve, 300));
    return true;
  } catch (error) {
    console.error('Failed to update device ID:', error);
    return false;
  }
}
