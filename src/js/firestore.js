import { db } from './firebase-config.js';
import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit
} from 'firebase/firestore';

// ============================================
// PRODUCT FUNCTIONS
// ============================================

// Add Product
export async function addProduct(productData) {
  try {
    const docRef = await addDoc(collection(db, 'products'), {
      ...productData,
      createdAt: new Date(),
      salesCount: 0,
      views: 0
    });
    return { success: true, id: docRef.id };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Get All Products
export async function getAllProducts() {
  try {
    const querySnapshot = await getDocs(collection(db, 'products'));
    const products = [];
    querySnapshot.forEach((doc) => {
      products.push({ id: doc.id, ...doc.data() });
    });
    return { success: true, products };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Get Product by ID
export async function getProductById(productId) {
  try {
    const docRef = doc(db, 'products', productId);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      return { success: true, product: { id: docSnap.id, ...docSnap.data() } };
    } else {
      return { success: false, error: 'Product not found' };
    }
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Update Product
export async function updateProduct(productId, updates) {
  try {
    const docRef = doc(db, 'products', productId);
    await updateDoc(docRef, updates);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Delete Product
export async function deleteProduct(productId) {
  try {
    await deleteDoc(doc(db, 'products', productId));
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Search Products by Filters
export async function searchProducts(filters) {
  try {
    let q = collection(db, 'products');
    
    // Apply filters
    if (filters.category) {
      q = query(q, where('category', '==', filters.category));
    }
    
    if (filters.skinType) {
      q = query(q, where('skinTypes', 'array-contains', filters.skinType));
    }
    
    if (filters.concern) {
      q = query(q, where('concerns', 'array-contains', filters.concern));
    }
    
    const querySnapshot = await getDocs(q);
    const products = [];
    querySnapshot.forEach((doc) => {
      products.push({ id: doc.id, ...doc.data() });
    });
    
    return { success: true, products };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================
// ORDER FUNCTIONS
// ============================================

// Create Order
export async function createOrder(orderData) {
  try {
    const docRef = await addDoc(collection(db, 'orders'), {
      ...orderData,
      createdAt: new Date(),
      status: 'pending'
    });
    return { success: true, id: docRef.id };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Get User Orders
export async function getUserOrders(userId) {
  try {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc')
    );
    
    const querySnapshot = await getDocs(q);
    const orders = querySnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        products: data.products || [] // ✅ ensure products array exists
      };
    });
    
    return { success: true, orders };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================
// USER PROFILE FUNCTIONS
// ============================================

// Create/Update User Profile
export async function updateUserProfile(userId, profileData) {
  try {
    const docRef = doc(db, 'users', userId);
    await updateDoc(docRef, profileData);
    return { success: true };
  } catch (error) {
    // If document doesn't exist, create it
    try {
      await addDoc(collection(db, 'users'), {
        userId,
        ...profileData,
        createdAt: new Date()
      });
      return { success: true };
    } catch (createError) {
      return { success: false, error: createError.message };
    }
  }
}

// Get User Profile
export async function getUserProfile(userId) {
  try {
    const q = query(collection(db, 'users'), where('userId', '==', userId));
    const querySnapshot = await getDocs(q);
    
    if (!querySnapshot.empty) {
      const doc = querySnapshot.docs[0];
      return { success: true, profile: { id: doc.id, ...doc.data() } };
    } else {
      return { success: false, error: 'Profile not found' };
    }
  } catch (error) {
    return { success: false, error: error.message };
  }
}