import { getCurrentUser } from './auth.js';
import { db } from './firebase-config.js';
import { 
  collection, 
  doc, 
  setDoc, 
  getDocs,
  deleteDoc,
  serverTimestamp
} from 'firebase/firestore';

// ═══════════════════════════════════════════════════════════════
// KEY MANAGEMENT
// ═══════════════════════════════════════════════════════════════

function getWishlistKey() {
  const user = getCurrentUser();
  
  if (user && user.uid) {
    const key = `dermamatch_wishlist_user_${user.uid}`;
    console.log('📌 Wishlist key (user):', key);
    return key;
  }
  
  const guestKey = 'dermamatch_wishlist_guest';
  console.log('📌 Wishlist key (guest):', guestKey);
  return guestKey;
}

// ═══════════════════════════════════════════════════════════════
// GET WISHLIST
// ═══════════════════════════════════════════════════════════════

export async function getWishlist() {
  const user = getCurrentUser();
  const key = getWishlistKey();

  console.log('🔍 Getting wishlist...');
  console.log('  User:', user ? user.email : 'null');
  console.log('  Key:', key);

  try {
    // Try Firestore for logged-in users
    if (user && user.uid) {
      console.log('  Trying Firestore...');
      try {
        const firestoreData = await getWishlistFromFirestore(user.uid);
        if (firestoreData && firestoreData.length > 0) {
          console.log(`  ✅ Found ${firestoreData.length} items in Firestore`);
          localStorage.setItem(key, JSON.stringify(firestoreData));
          return firestoreData;
        } else {
          console.log('  ⚠️ No data in Firestore');
        }
      } catch (error) {
        console.warn('  ⚠️ Firestore read failed:', error.message);
      }
    }
  } catch (error) {
    console.warn('Firestore error:', error.message);
  }

  // Fallback to localStorage
  console.log('  Trying localStorage...');
  try {
    const stored = localStorage.getItem(key);
    if (stored) {
      const parsed = JSON.parse(stored);
      console.log(`  ✅ Found ${parsed.length} items in localStorage`);
      return parsed;
    } else {
      console.log('  ⚠️ No data in localStorage');
      return [];
    }
  } catch (e) {
    console.error('  ❌ Parse error:', e);
    return [];
  }
}

// ═══════════════════════════════════════════════════════════════
// ADD TO WISHLIST
// ═══════════════════════════════════════════════════════════════

export async function addToWishlist(product) {
  if (!product || !product.id) {
    console.error('❌ Invalid product');
    return { success: false, error: 'Invalid product' };
  }

  const user = getCurrentUser();
  const key = getWishlistKey();

  console.log(`➕ Adding to wishlist: ${product.name}`);
  console.log('  User:', user ? user.email : 'guest');
  console.log('  Key:', key);
  
  try {
    const wishlist = await getWishlist();

    // Check if already exists
    if (wishlist.some(item => String(item.id) === String(product.id))) {
      console.log('⚠️ Already in wishlist');
      return { success: false, error: 'Already in wishlist', duplicate: true };
    }

    const item = {
      id: String(product.id),
      name: product.name || 'Product',
      brand: product.brand || '',
      price: parseFloat(product.price) || 0,
      imageUrl: product.imageUrl || '',
      addedAt: new Date().toISOString()
    };

    // Add to wishlist
    wishlist.push(item);

    // Save to localStorage
    localStorage.setItem(key, JSON.stringify(wishlist));
    console.log(`✅ Saved to localStorage. Total items: ${wishlist.length}`);

    // Sync to Firestore if logged in
    if (user && user.uid) {
      try {
        await saveWishlistToFirestore(user.uid, wishlist);
        console.log('✅ Synced to Firestore');
      } catch (error) {
        console.warn('⚠️ Firestore sync failed:', error.message);
      }
    }

    return { success: true, item };
  } catch (error) {
    console.error('❌ Add to wishlist error:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════════════════════════
// REMOVE FROM WISHLIST
// ═══════════════════════════════════════════════════════════════

export async function removeFromWishlist(productId) {
  const user = getCurrentUser();
  const key = getWishlistKey();

  console.log(`🗑️ Removing from wishlist: ${productId}`);

  try {
    const wishlist = await getWishlist();
    const updated = wishlist.filter(item => String(item.id) !== String(productId));

    // Save to localStorage
    localStorage.setItem(key, JSON.stringify(updated));
    console.log(`✅ Removed. Remaining items: ${updated.length}`);

    // Sync to Firestore if logged in
    if (user && user.uid) {
      try {
        await saveWishlistToFirestore(user.uid, updated);
        console.log('✅ Synced to Firestore');
      } catch (error) {
        console.warn('⚠️ Firestore sync failed:', error.message);
      }
    }

    return { success: true };
  } catch (error) {
    console.error('❌ Remove error:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════════════════════════
// CHECK IF IN WISHLIST
// ═══════════════════════════════════════════════════════════════

export async function isInWishlist(productId) {
  try {
    const wishlist = await getWishlist();
    return wishlist.some(item => String(item.id) === String(productId));
  } catch (error) {
    console.error('Check error:', error);
    return false;
  }
}

// ═══════════════════════════════════════════════════════════════
// CLEAR WISHLIST ON LOGOUT
// ═══════════════════════════════════════════════════════════════

export function clearWishlistStorage() {
  const user = getCurrentUser();
  if (user && user.uid) {
    const key = `dermamatch_wishlist_user_${user.uid}`;
    localStorage.removeItem(key);
    console.log('🗑️ Wishlist cleared:', key);
  }
}

// ═══════════════════════════════════════════════════════════════
// MERGE GUEST WISHLIST ON LOGIN
// ═══════════════════════════════════════════════════════════════

export async function mergeGuestWishlist(userId) {
  const guestKey = 'dermamatch_wishlist_guest';
  const guestWishlist = JSON.parse(localStorage.getItem(guestKey) || '[]');
  
  if (guestWishlist.length === 0) {
    console.log('✓ No guest wishlist to merge');
    return;
  }

  console.log(`🔄 Merging ${guestWishlist.length} guest wishlist items...`);

  try {
    const userWishlist = await getWishlistFromFirestore(userId);
    const existingIds = new Set(userWishlist.map(item => String(item.id)));
    const newItems = guestWishlist.filter(item => !existingIds.has(String(item.id)));

    if (newItems.length > 0) {
      const merged = [...userWishlist, ...newItems];
      await saveWishlistToFirestore(userId, merged);
      localStorage.setItem(`dermamatch_wishlist_user_${userId}`, JSON.stringify(merged));
      console.log(`✅ Merged ${newItems.length} items`);
    } else {
      console.log('✓ All items already exist');
    }

    localStorage.removeItem(guestKey);
  } catch (error) {
    console.error('❌ Merge failed:', error);
  }
}

// ═══════════════════════════════════════════════════════════════
// FIRESTORE OPERATIONS
// ═══════════════════════════════════════════════════════════════

async function getWishlistFromFirestore(userId) {
  try {
    const snapshot = await getDocs(
      collection(db, 'users', userId, 'wishlist')
    );
    const items = [];
    snapshot.forEach(doc => {
      items.push({ id: doc.id, ...doc.data() });
    });
    return items;
  } catch (error) {
    console.warn('Firestore read error:', error.message);
    return [];
  }
}

async function saveWishlistToFirestore(userId, wishlist) {
  try {
    // Save each item
    for (const item of wishlist) {
      await setDoc(
        doc(db, 'users', userId, 'wishlist', String(item.id)),
        { ...item, syncedAt: serverTimestamp() }
      );
    }

    // Delete removed items
    const existing = await getDocs(collection(db, 'users', userId, 'wishlist'));
    const currentIds = new Set(wishlist.map(i => String(i.id)));
    
    for (const docSnapshot of existing.docs) {
      if (!currentIds.has(docSnapshot.id)) {
        await deleteDoc(docSnapshot.ref);
      }
    }
  } catch (error) {
    console.error('Firestore write error:', error);
    throw error;
  }
}

console.log('✅ wishlist-manager.js loaded');