/**
 * Device ID Management
 * Generates and stores unique device ID for multi-device safety
 */

const DEVICE_ID_KEY = 'creasecast_deviceId';

export function getDeviceId(): string {
  let deviceId = localStorage.getItem(DEVICE_ID_KEY);
  
  if (!deviceId) {
    // Generate a new device ID
    deviceId = generateDeviceId();
    localStorage.setItem(DEVICE_ID_KEY, deviceId);
  }
  
  return deviceId;
}

function generateDeviceId(): string {
  // Generate unique device ID using browser fingerprinting
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 15);
  const userAgent = navigator.userAgent.replace(/\s+/g, '');
  const screenInfo = `${window.screen.width}x${window.screen.height}`;
  
  // Create hash-like string
  const components = [timestamp, random, userAgent, screenInfo].join('-');
  
  // Simple hash function
  let hash = 0;
  for (let i = 0; i < components.length; i++) {
    const char = components.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  
  return `device_${Math.abs(hash).toString(36)}_${timestamp}`;
}

export function clearDeviceId(): void {
  localStorage.removeItem(DEVICE_ID_KEY);
}
