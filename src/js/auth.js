import { auth } from './firebase-config.js';
import { 
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth';

// ═══════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════

let currentUser = null;
let authInitialized = false;

// ═══════════════════════════════════════════════════════════════
// INITIALIZE AUTH
// ═══════════════════════════════════════════════════════════════

export function initializeAuth(callback) {
  if (authInitialized) {
    console.log('✓ Auth already initialized');
    if (callback && typeof callback === 'function') {
      callback(currentUser);
    }
    return () => {};
  }

  console.log('🔄 Initializing Auth...');
  authInitialized = true;

  return onAuthStateChanged(auth, (user) => {
    currentUser = user;
    
    if (user) {
      console.log(`✅ Auth initialized - User: ${user.email}`);
    } else {
      console.log('❌ Auth initialized - No user');
    }
    
    if (callback && typeof callback === 'function') {
      try {
        callback(user);
      } catch (error) {
        console.error('Callback error:', error);
      }
    }
  });
}

// ═══════════════════════════════════════════════════════════════
// GET CURRENT USER
// ═══════════════════════════════════════════════════════════════

export function getCurrentUser() {
  return currentUser;
}

// ═══════════════════════════════════════════════════════════════
// CHECK AUTH STATE (Legacy - for compatibility)
// ═══════════════════════════════════════════════════════════════

export function checkAuthState(callback) {
  return onAuthStateChanged(auth, callback);
}

// ═══════════════════════════════════════════════════════════════
// IS AUTHENTICATED
// ═══════════════════════════════════════════════════════════════

export function isAuthenticated() {
  return currentUser !== null && currentUser !== undefined;
}

// ═══════════════════════════════════════════════════════════════
// SIGN UP
// ═══════════════════════════════════════════════════════════════

export async function signUp(email, password, displayName) {
  try {
    console.log('📝 Signing up...');
    
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    if (displayName) {
      await updateProfile(user, { displayName });
    }
    
    currentUser = user;
    console.log(`✅ Sign up successful: ${email}`);
    
    return { success: true, user };
  } catch (error) {
    console.error('❌ Sign up error:', error.message);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════════════════════════
// SIGN IN
// ═══════════════════════════════════════════════════════════════

export async function signIn(email, password) {
  try {
    console.log('🔐 Signing in...');
    
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    currentUser = user;
    console.log(`✅ Sign in successful: ${email}`);
    
    return { success: true, user };
  } catch (error) {
    console.error('❌ Sign in error:', error.message);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════════════════════════
// LOG OUT
// ═══════════════════════════════════════════════════════════════

export async function logOut() {
  try {
    console.log('🚪 Signing out...');
    
    await signOut(auth);
    currentUser = null;
    
    console.log('✅ Sign out successful');
    return { success: true };
  } catch (error) {
    console.error('❌ Sign out error:', error.message);
    return { success: false, error: error.message };
  }
}

console.log('✅ auth.js loaded');