import { initializeAuth, getCurrentUser, logOut } from './auth.js';
import { db } from './firebase-config.js';
import { collection, query, where, getDocs } from 'firebase/firestore';

let currentUserRole = null;
let authUnsubscribe = null;

// ═══════════════════════════════════════════════════════════════
// INITIALIZE NAVIGATION - Call once per page
// ════════════════════���══════════════════════════════════════════

export function initializeNavigation() {
  console.log('🎯 Initializing navigation...');
  
  // Set up auth state listener
  authUnsubscribe = initializeAuth(handleAuthStateChange);
}

// ═══════════════════════════════════════════════════════════════
// HANDLE AUTH STATE CHANGES
// ═══════════════════════════════════════════════════════════════

async function handleAuthStateChange(user) {
  console.log('🔐 Auth state changed:', user ? `✓ ${user.email}` : '❌ Not signed in');
  
  if (user) {
    // ╔════════════════════════════════════════════════════════╗
    // ║ USER SIGNED IN - Update UI and merge guest data       ║
    // ╚════════════════════════════════════════════════════════╝
    
    await updateNavigationForSignedInUser(user);
    
    // Merge guest data into user account
    await mergeGuestDataOnSignIn(user);
    
  } else {
    // ╔════════════════════════════════════════════════════════╗
    // ║ USER SIGNED OUT - Reset UI                            ║
    // ╚════════════════════════════════════════════════════════╝
    
    updateNavigationForGuest();
  }
  
  // Update cart badge on every auth change
  updateCartBadge();
}

// ═══════════════════════════════════════════════════════════════
// UPDATE NAVIGATION FOR SIGNED-IN USER
// ═══════════════════════════════════════════════════════════════

async function updateNavigationForSignedInUser(user) {
  console.log('👤 Updating nav for signed-in user...');
  
  try {
    // Get user role from Firestore
    const usersRef = collection(db, 'users');
    const q = query(usersRef, where('userId', '==', user.uid));
    const querySnapshot = await getDocs(q);

    if (!querySnapshot.empty) {
      const userDoc = querySnapshot.docs[0];
      const userData = userDoc.data();
      currentUserRole = userData.role || 'customer';
      console.log('✅ User role:', currentUserRole);
    } else {
      currentUserRole = 'customer';
    }
  } catch (error) {
    console.error('Error getting user role:', error);
    currentUserRole = 'customer';
  }

  // Update auth link to show profile dropdown
  const authLink = document.getElementById('authLink');
  if (authLink) {
    const userName = user.displayName || user.email.split('@')[0];
    authLink.innerHTML = `👤 ${userName}`;
    authLink.href = '#';
    authLink.onclick = (e) => e.preventDefault();
    
    // Create dropdown menu
    createProfileDropdown(authLink, user);
  }

  // Show/hide admin link based on role
  showAdminLinkIfNeeded();
}

// ═══════════════════════════════════════════════════════════════
// UPDATE NAVIGATION FOR GUEST
// ═══════════════════════════════════════════════════════════════

function updateNavigationForGuest() {
  console.log('🚪 Updating nav for guest...');
  
  const authLink = document.getElementById('authLink');
  if (authLink) {
    authLink.textContent = '🔐 Sign In';
    authLink.href = '/src/pages/auth.html';
    authLink.onclick = null;
    
    // Remove dropdown if exists
    const dropdown = document.getElementById('profile-dropdown');
    if (dropdown) {
      dropdown.remove();
    }
  }

  // Hide admin link for guests
  const adminLink = document.querySelector('a[href="/src/pages/admin.html"]');
  if (adminLink) {
    adminLink.parentElement.style.display = 'none';
  }
}

// ═══════════════════════════════════════════════════════════════
// SHOW ADMIN LINK IF NEEDED
// ═══════════════════════════════════════════════════════════════

function showAdminLinkIfNeeded() {
  const adminLink = document.querySelector('a[href="/src/pages/admin.html"]');
  if (adminLink) {
    const adminListItem = adminLink.parentElement;
    if (currentUserRole === 'admin') {
      adminListItem.style.display = 'list-item';
      console.log('✅ Admin link visible');
    } else {
      adminListItem.style.display = 'none';
    }
  }
}

// ═══════════════════════════════════════════════════════════════
// CREATE PROFILE DROPDOWN MENU
// ═══════════════════════════════════════════════════════════════

function createProfileDropdown(authLink, user) {
  // Remove existing dropdown
  let dropdown = document.getElementById('profile-dropdown');
  if (dropdown) {
    dropdown.remove();
  }

  // Create new dropdown
  dropdown = document.createElement('div');
  dropdown.id = 'profile-dropdown';
  dropdown.style.cssText = `
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    background: white;
    border-radius: var(--radius-md);
    box-shadow: 0 8px 24px rgba(0,0,0,0.15);
    min-width: 220px;
    display: none;
    z-index: 1000;
    overflow: hidden;
    border: 1px solid var(--warm-ivory);
  `;

  const isAdmin = currentUserRole === 'admin';

  // Build dropdown HTML
  dropdown.innerHTML = `
    <div style="padding: var(--space-md); border-bottom: 1px solid var(--warm-ivory); background: var(--sage-light);">
      <div style="font-weight: var(--weight-semibold); margin-bottom: var(--space-xs); color: var(--charcoal);">
        ${user.displayName || 'User'}
      </div>
      <div style="font-size: var(--font-body-sm); color: var(--charcoal-light);">
        ${user.email}
      </div>
      ${isAdmin ? '<div style="margin-top: var(--space-xs);"><span style="font-size: 10px; background: #FFD700; color: #333; padding: 2px 6px; border-radius: 4px; font-weight: bold;">ADMIN</span></div>' : ''}
    </div>
    
    <div style="padding: var(--space-sm) 0;">
      <a href="/src/pages/profile.html" class="dropdown-link" style="display: flex; align-items: center; padding: var(--space-sm) var(--space-lg); color: var(--charcoal); text-decoration: none; transition: background 0.2s;">
        <span style="margin-right: var(--space-sm);">👤</span> My Profile
      </a>
      <a href="/src/pages/orders.html" class="dropdown-link" style="display: flex; align-items: center; padding: var(--space-sm) var(--space-lg); color: var(--charcoal); text-decoration: none; transition: background 0.2s;">
        <span style="margin-right: var(--space-sm);">📦</span> My Orders
      </a>
      <a href="/src/pages/wishlist.html" class="dropdown-link" style="display: flex; align-items: center; padding: var(--space-sm) var(--space-lg); color: var(--charcoal); text-decoration: none; transition: background 0.2s;">
        <span style="margin-right: var(--space-sm);">♥</span> Wishlist
      </a>
      ${isAdmin ? '<div style="height: 1px; background: var(--warm-ivory); margin: var(--space-sm) 0;"></div><a href="/src/pages/admin.html" class="dropdown-link" style="display: flex; align-items: center; padding: var(--space-sm) var(--space-lg); color: var(--charcoal); text-decoration: none; transition: background 0.2s;"><span style="margin-right: var(--space-sm);">⚙️</span> Admin Dashboard</a>' : ''}
      <div style="height: 1px; background: var(--warm-ivory); margin: var(--space-sm) 0;"></div>
      <button id="signOutBtn" style="display: flex; align-items: center; width: 100%; padding: var(--space-sm) var(--space-lg); color: #C62828; background: none; border: none; cursor: pointer; text-align: left; transition: background 0.2s;">
        <span style="margin-right: var(--space-sm);">🚪</span> Sign Out
      </button>
    </div>
  `;

  // Add hover effects to dropdown links
  dropdown.querySelectorAll('.dropdown-link, #signOutBtn').forEach(link => {
    link.addEventListener('mouseover', () => {
      link.style.background = 'var(--sage-light)';
    });
    link.addEventListener('mouseout', () => {
      link.style.background = 'transparent';
    });
  });

  // Position dropdown
  const authLinkParent = authLink.parentElement;
  authLinkParent.style.position = 'relative';
  authLinkParent.appendChild(dropdown);

  // ═══════════════════════════════════════════════════════════════
  // TOGGLE DROPDOWN
  // ═══════════════════════════════════════════════════════════════
  
  authLink.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const isVisible = dropdown.style.display === 'block';
    dropdown.style.display = isVisible ? 'none' : 'block';
  });

  // Close dropdown when clicking outside
  document.addEventListener('click', (e) => {
    if (!authLink.contains(e.target) && !dropdown.contains(e.target)) {
      dropdown.style.display = 'none';
    }
  });

  // ═══════════════════════════════════════════════════════════════
  // SIGN OUT HANDLER
  // ═══════════════════════════════════════════════════════════════
  
  const signOutBtn = dropdown.querySelector('#signOutBtn');
  signOutBtn.addEventListener('click', handleSignOut);
}

// ═══════════════════════════════════════════════════════════════
// SIGN OUT HANDLER - Clear user data and redirect
// ═══════════════════════════════════════════════════════════════

async function handleSignOut(e) {
  e.preventDefault();
  e.stopPropagation();
  
  if (!confirm('Are you sure you want to sign out?')) {
    return;
  }
  
  try {
    console.log('🚪 Signing out...');
    
    // Sign out from Firebase
    const result = await logOut();
    
    if (result.success) {
      console.log('✅ Signed out successfully');
      showNotification('✓ Signed out successfully!', 'success');
      
      // Redirect after brief delay
      setTimeout(() => {
        window.location.href = '/';
      }, 500);
    } else {
      showNotification('Error: ' + result.error, 'error');
    }
  } catch (error) {
    console.error('❌ Sign out error:', error);
    showNotification('Error signing out', 'error');
  }
}

// ═══════════════════════════════════════════════════════════════
// MERGE GUEST DATA ON SIGN-IN
// ═══════════════════════════════════════════════════════════════

async function mergeGuestDataOnSignIn(user) {
  console.log('🔄 Merging guest data...');
  
  try {
    // Dynamically import managers
    const wishlistManager = await import('./wishlist-manager.js');
    const ordersManager = await import('./orders-manager.js');
    
    // Merge guest wishlist
    if (wishlistManager.mergeGuestWishlist) {
      try {
        await wishlistManager.mergeGuestWishlist(user.uid);
        console.log('✅ Wishlist merged');
      } catch (error) {
        console.warn('⚠️ Wishlist merge failed:', error.message);
      }
    }
    
    // Migrate guest orders
    if (ordersManager.migrateGuestOrders) {
      try {
        await ordersManager.migrateGuestOrders(user.uid, user.email);
        console.log('✅ Orders migrated');
      } catch (error) {
        console.warn('⚠️ Orders migration failed:', error.message);
      }
    }
    
  } catch (error) {
    console.warn('⚠️ Guest data merge skipped:', error.message);
  }
}

// ═══════════════════════════════════════════════════════════════
// UPDATE CART BADGE
// ═══════════════════════════════════════════════════════════════

function updateCartBadge() {
  try {
    const cart = JSON.parse(localStorage.getItem('dermamatch_cart') || '[]');
    const totalItems = cart.reduce((sum, item) => sum + (parseInt(item.quantity) || 1), 0);
    const badge = document.getElementById('cart-badge');
    
    if (badge) {
      badge.textContent = totalItems;
      badge.style.display = totalItems > 0 ? 'flex' : 'none';
    }
  } catch (error) {
    console.warn('Cart badge error:', error);
  }
}

// ═══════════════════════════════════════════════════════════════
// NOTIFICATION HELPER
// ═══════════════════════════════════════════════════════════════

function showNotification(message, type = 'info') {
  const colors = {
    success: '#A8C3B0',
    error: '#C62828',
    info: '#3A3A3A'
  };
  
  const notification = document.createElement('div');
  notification.style.cssText = `
    position: fixed;
    top: 80px;
    right: 20px;
    padding: 1rem 1.5rem;
    background: ${colors[type] || colors.info};
    color: white;
    border-radius: var(--radius-md);
    box-shadow: 0 8px 24px rgba(0,0,0,0.15);
    z-index: 10000;
    animation: slideIn 0.3s ease-out;
  `;
  notification.textContent = message;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease-out';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

// ═══════════════════════════════════════════════════════════════
// CLEANUP - Call on page unload (optional)
// ═══════════════════════════════════════════════════════════════

export function destroyNavigation() {
  if (authUnsubscribe && typeof authUnsubscribe === 'function') {
    authUnsubscribe();
    console.log('🧹 Navigation cleaned up');
  }
}

// ═══════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════

export function getCurrentUserRole() {
  return currentUserRole;
}

console.log('✅ navigation.js loaded');