/**
 * ORDERS MANAGER - User-Specific Storage with Firestore Integration
 */

import { getCurrentUser } from './auth.js';
import { db } from './firebase-config.js';
import { 
  collection, 
  addDoc, 
  query,
  where,
  getDocs,
  orderBy,
  serverTimestamp,
  doc,
  getDoc
} from 'firebase/firestore';

// ═══════════════════════════════════════════════════════════════
// STORAGE KEY MANAGEMENT
// ═══════════════════════════════════════════════════════════════

function getOrdersKey() {
  const user = getCurrentUser();
  return user 
    ? `dermamatch_orders_${user.uid}` 
    : 'dermamatch_orders_guest';
}

// ═══════════════════════════════════════════════════════════════
// GET ORDERS (User-Specific)
// ═══════════════════════════════════════════════════════════════

export async function getOrders() {
  const user = getCurrentUser();
  
  if (user) {
    try {
      const firestoreOrders = await getOrdersFromFirestore(user.uid);
      if (firestoreOrders.length > 0) {
        localStorage.setItem(getOrdersKey(), JSON.stringify(firestoreOrders));
        return firestoreOrders;
      }
    } catch (error) {
      console.warn('⚠️ Firestore fetch failed, using localStorage:', error);
    }
  }
  
  try {
    return JSON.parse(localStorage.getItem(getOrdersKey()) || '[]');
  } catch (e) {
    console.error('❌ Failed to parse orders:', e);
    return [];
  }
}

// ═══════════════════════════════════════════════════════════════
// CREATE ORDER - With Firestore & Tracking
// ═══════════════════════════════════════════════════════════════

export async function createOrder(orderData) {
  const user = getCurrentUser();
  
  // Generate order number
  const orderNumber = generateOrderNumber();
  
  const order = {
    orderNumber,
    userId: user ? user.uid : 'guest',
    userEmail: user ? user.email : orderData.customerInfo?.email || 'guest',
    items: orderData.items || [],
    subtotal: orderData.subtotal || 0,
    shipping: orderData.shipping || 0,
    tax: orderData.tax || 0,
    total: orderData.total || orderData.totalAmount || 0,
    customerInfo: orderData.customerInfo || {},
    paymentMethod: orderData.paymentType || 'card',
    status: 'confirmed',
    date: new Date().toISOString(),
    createdAt: new Date(),
    // Tracking info
    trackingNumber: generateTrackingNumber(),
    timeline: [
      { 
        status: 'Order Placed', 
        date: new Date().toISOString(), 
        icon: '✓', 
        completed: true 
      },
      { 
        status: 'Processing', 
        date: new Date(Date.now() + 86400000).toISOString(), 
        icon: '✓', 
        completed: false 
      },
      { 
        status: 'Shipped', 
        date: new Date(Date.now() + 172800000).toISOString(), 
        icon: '📦', 
        completed: false 
      },
      { 
        status: 'In Transit', 
        date: new Date(Date.now() + 259200000).toISOString(), 
        icon: '📦', 
        completed: false 
      },
      { 
        status: 'Delivered', 
        date: new Date(Date.now() + 432000000).toISOString(), 
        icon: '📍', 
        completed: false 
      }
    ]
  };
  
  // Save to localStorage
  const orders = await getOrders();
  orders.unshift(order);
  localStorage.setItem(getOrdersKey(), JSON.stringify(orders));
  
  // Save to Firestore if signed in
  if (user) {
    try {
      await saveOrderToFirestore(order);
      console.log('✅ Order saved to Firestore');
    } catch (error) {
      console.error('❌ Firestore save failed:', error);
    }
  }
  
  return { 
    success: true, 
    order,
    orderNumber,
    trackingNumber: order.trackingNumber
  };
}

// ═══════════════════════════════════════════════════════════════
// TRACK ORDER - Search by Order Number & Email
// ═══════════════════════════════════════════════════════════════

export async function trackOrder(orderNumber, email) {
  try {
    console.log(`🔍 Tracking order: ${orderNumber}`);
    
    // Try Firestore first
    const result = await trackOrderInFirestore(orderNumber, email);
    if (result) {
      console.log('✅ Order found in Firestore');
      return { success: true, order: result };
    }

    // Fallback to localStorage for guest orders
    const orders = JSON.parse(localStorage.getItem('dermamatch_orders_guest') || '[]');
    const order = orders.find(o => 
      o.orderNumber === orderNumber && 
      o.userEmail.toLowerCase() === email.toLowerCase()
    );

    if (order) {
      console.log('✅ Order found in localStorage');
      return { success: true, order };
    }

    console.log('❌ Order not found');
    return { success: false, error: 'Order not found' };
  } catch (error) {
    console.error('❌ Track order error:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════════════════════════
// UPDATE ORDER STATUS - For admin
// ═══════════════════════════════════════════════════════════════

export async function updateOrderStatus(orderId, newStatus) {
  try {
    await updateOrderStatusInFirestore(orderId, newStatus);
    console.log(`✅ Order status updated to: ${newStatus}`);
    return { success: true };
  } catch (error) {
    console.error('❌ Update error:', error);
    return { success: false, error: error.message };
  }
}

// ═══════════════════════════════════════════════════════════════
// CLEAR ORDERS (On Logout)
// ═══════════════════════════════════════════════════════════════

export function clearOrdersStorage() {
  const user = getCurrentUser();
  if (user) {
    const key = `dermamatch_orders_${user.uid}`;
    localStorage.removeItem(key);
    console.log('🗑️ Orders cleared');
  }
}

// ═══════════════════════════════════════════════════════════════
// MIGRATE GUEST ORDERS ON SIGN-IN
// ═══════════════════════════════════════════════════════════════

export async function migrateGuestOrders(userId, userEmail) {
  const guestKey = 'dermamatch_orders_guest';
  const guestOrders = JSON.parse(localStorage.getItem(guestKey) || '[]');
  
  if (guestOrders.length === 0) return;
  
  console.log(`🔄 Migrating ${guestOrders.length} guest orders...`);
  
  try {
    for (const order of guestOrders) {
      const updatedOrder = {
        ...order,
        userId,
        userEmail,
        migratedAt: new Date().toISOString()
      };
      
      await saveOrderToFirestore(updatedOrder);
    }
    
    localStorage.setItem(`dermamatch_orders_${userId}`, JSON.stringify(guestOrders));
    localStorage.removeItem(guestKey);
    
    console.log(`✅ Migrated ${guestOrders.length} orders`);
  } catch (error) {
    console.error('❌ Order migration failed:', error);
  }
}

// ═══════════════════════════════════════════════════════════════
// FIRESTORE OPERATIONS
// ═══════════════════════════════════════════════════════════════

async function getOrdersFromFirestore(userId) {
  try {
    const ordersRef = collection(db, 'orders');
    const q = query(
      ordersRef,
      where('userId', '==', userId),
      orderBy('createdAt', 'desc')
    );
    
    const snapshot = await getDocs(q);
    const orders = [];
    
    snapshot.forEach(doc => {
      const data = doc.data();
      orders.push({
        id: doc.id,
        ...data,
        date: data.createdAt?.toDate?.()?.toISOString() || data.date
      });
    });
    
    return orders;
  } catch (error) {
    console.error('❌ Firestore fetch error:', error);
    return [];
  }
}

async function saveOrderToFirestore(order) {
  const ordersRef = collection(db, 'orders');
  const docRef = await addDoc(ordersRef, {
    ...order,
    createdAt: serverTimestamp()
  });
  return docRef.id;
}

async function trackOrderInFirestore(orderNumber, email) {
  try {
    const ordersRef = collection(db, 'orders');
    const q = query(
      ordersRef,
      where('orderNumber', '==', orderNumber),
      where('userEmail', '==', email.toLowerCase())
    );
    
    const snapshot = await getDocs(q);
    
    if (snapshot.empty) return null;
    
    const doc = snapshot.docs[0];
    const data = doc.data();
    
    return {
      id: doc.id,
      ...data,
      date: data.createdAt?.toDate?.()?.toISOString() || data.date
    };
  } catch (error) {
    console.error('❌ Firestore track error:', error);
    return null;
  }
}

async function updateOrderStatusInFirestore(orderId, newStatus) {
  try {
    const orderRef = doc(db, 'orders', orderId);
    const orderSnap = await getDoc(orderRef);
    
    if (!orderSnap.exists()) {
      throw new Error('Order not found');
    }
    
    const orderData = orderSnap.data();
    const timeline = orderData.timeline || [];
    
    // Update timeline
    const updatedTimeline = timeline.map(step => ({
      ...step,
      completed: newStatus === 'delivered' || 
                 (step.status === 'Order Placed' && newStatus !== 'pending') ||
                 (step.status === 'Processing' && newStatus !== 'confirmed') ||
                 (step.status === 'Shipped' && (newStatus === 'shipped' || newStatus === 'delivered')) ||
                 (step.status === 'In Transit' && newStatus === 'delivered')
    }));
    
    await updateDoc(orderRef, {
      status: newStatus,
      timeline: updatedTimeline,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('❌ Update error:', error);
    throw error;
  }
}

// ════════════════════════���══════════════════════════════════════
// UTILITIES
// ═══════════════════════════════════════════════════════════════

function generateOrderNumber() {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `DM-${timestamp}-${random}`;
}

function generateTrackingNumber() {
  // Generate a realistic tracking number (12 digits)
  return Math.random().toString().substring(2, 14);
}

console.log('✅ orders-manager.js loaded');