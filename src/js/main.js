
import { getAllProducts, getProductById } from './firestore.js';
import { parseUserInput, rankProducts, getMatchExplanation } from './matching-logic.js';
import { initializeNavigation } from './navigation.js';
import { addToCart, initializeCartBadge } from './cart-manager.js';
import { analyzeSkinImage, getAnalysisExplanation, initializeSkinAnalysisAI } from './ai-skin-analysis.js';

// ═══════════════════════════════════════════════════════════════
// STATE MANAGEMENT
// ═══════════════════════════════════════════════════════════════

const state = {
  isInitialized: false,
  currentProducts: [],
  isProcessing: false
};

// ═══════════════════════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', initializeApp);

async function initializeApp() {
  if (state.isInitialized) {
    console.warn('⚠️ App already initialized');
    return;
  }

  console.log('🚀 Initializing DermaMatch Homepage...');

  try {
    // 1. Navigation & Auth (synchronous)
    initializeNavigation();
    
    // 2. Cart badge (synchronous)
    initializeCartBadge();
    
    // 3. AI model (background, non-blocking)
    initializeSkinAnalysisAI().catch(err => {
      console.warn('⚠️ AI skin analysis unavailable:', err.message);
    });
    
    // 4. Trending products (async, with error handling)
    await loadTrendingProducts();
    
    // 5. Event listeners (must be last)
    attachEventListeners();
    
    state.isInitialized = true;
    console.log('✅ Homepage initialized successfully');
    
  } catch (error) {
    console.error('❌ Initialization failed:', error);
    showNotification('Failed to load page. Please refresh.', 'error');
  }
}

// ═══════════════════════════════════════════════════════════════
// EVENT LISTENERS - Attached once, never duplicated
// ═══════════════════════════════════════════════════════════════

function attachEventListeners() {
  // Find Matches Button
  const findMatchBtn = document.getElementById('findMatchBtn');
  if (findMatchBtn) {
    findMatchBtn.addEventListener('click', handleFindMatches);
  }
  
  // Upload Image Button
  const uploadImageBtn = document.getElementById('uploadImageBtn');
  const imageUpload = document.getElementById('imageUpload');
  
  if (uploadImageBtn && imageUpload) {
    uploadImageBtn.addEventListener('click', () => imageUpload.click());
    imageUpload.addEventListener('change', handleImageUpload);
  }
  
  // Quick search buttons
  document.querySelectorAll('.quick-search').forEach(btn => {
    btn.addEventListener('click', function() {
      const query = this.getAttribute('data-query');
      const promptInput = document.getElementById('skinPrompt');
      if (promptInput) {
        promptInput.value = query;
        handleFindMatches();
      }
    });
  });
  
  console.log('✅ Event listeners attached');
}

// ═══════════════════════════════════════════════════════════════
// FEATURE: FIND MATCHES
// ═══════════════════════════════════════════════════════════════

async function handleFindMatches() {
  if (state.isProcessing) {
    console.log('⏳ Already processing...');
    return;
  }

  const promptInput = document.getElementById('skinPrompt');
  const promptText = promptInput?.value?.trim() || '';
  
  if (!promptText) {
    showNotification('Please describe your skin first!', 'warning');
    promptInput?.focus();
    return;
  }

  state.isProcessing = true;
  showLoader(true);

  try {
    // Parse user input
    const userInput = parseUserInput(promptText);
    console.log('📋 Parsed:', userInput);
    
    // Fetch products
    const result = await getAllProducts();
    if (!result.success) {
      throw new Error(result.error || 'Failed to fetch products');
    }
    
    // Rank products
    const rankedProducts = rankProducts(result.products, userInput);
    const matches = rankedProducts.filter(p => p.matchScore >= 20);
    
    if (matches.length === 0) {
      showNotification('No strong matches found. Try adjusting your description.', 'info');
      return;
    }
    
    // Display results
    displayMatchedProducts(matches, userInput);
    showNotification(`✨ Found ${matches.length} matches!`, 'success');
    
    // Scroll to results
    setTimeout(() => {
      document.getElementById('resultsSection')?.scrollIntoView({ 
        behavior: 'smooth',
        block: 'start'
      });
    }, 300);
    
  } catch (error) {
    console.error('❌ Find matches error:', error);
    showNotification('Something went wrong. Please try again.', 'error');
  } finally {
    state.isProcessing = false;
    showLoader(false);
  }
}

function displayMatchedProducts(products, userInput) {
  const resultsSection = document.getElementById('resultsSection');
  const productsGrid = document.getElementById('productsGrid');
  
  if (!resultsSection || !productsGrid) return;
  
  resultsSection.style.display = 'block';
  productsGrid.innerHTML = '';
  
  products.slice(0, 9).forEach(product => {
    const card = createProductCard(product, userInput);
    productsGrid.appendChild(card);
  });
}

// ═══════════════════════════════════════════════════════════════
// FEATURE: AI IMAGE UPLOAD
// ═══════════════════════════════════════════════════════════════

async function handleImageUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  
  // Validate
  if (!file.type.startsWith('image/')) {
    showNotification('Please upload a valid image file', 'error');
    return;
  }
  
  if (file.size > 5 * 1024 * 1024) {
    showNotification('Image too large. Max 5MB', 'error');
    return;
  }
  
  showNotification('🤖 Analyzing your skin...', 'info');
  
  try {
    const result = await analyzeSkinImage(file);
    
    if (result.success) {
      showAIAnalysisModal(result);
    } else {
      throw new Error(result.error);
    }
  } catch (error) {
    console.error('❌ AI analysis error:', error);
    showNotification('AI analysis failed. Please describe your skin manually.', 'warning');
  }
}

function showAIAnalysisModal(aiResult) {
  const { analysis, preview } = aiResult;
  
  const modal = document.createElement('div');
  modal.className = 'modal-overlay active';
  modal.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <h3>🤖 AI Skin Analysis</h3>
        <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">×</button>
      </div>
      
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-lg); margin-bottom: var(--space-lg);">
        <div>
          <img src="${preview}" alt="Your skin" style="width: 100%; border-radius: var(--radius-md);">
        </div>
        
        <div>
          <div style="margin-bottom: var(--space-md);">
            <label style="font-size: var(--font-body-sm); color: var(--charcoal-light);">SKIN TYPE</label>
            <div style="padding: var(--space-md); background: var(--sage-light); border-radius: var(--radius-sm); margin-top: var(--space-xs);">
              <strong style="font-size: var(--font-h4); color: var(--sage-dark); text-transform: capitalize;">
                ${analysis.skinType}
              </strong>
            </div>
          </div>
          
          <div style="margin-bottom: var(--space-md);">
            <label style="font-size: var(--font-body-sm); color: var(--charcoal-light);">CONCERNS</label>
            <div style="display: flex; flex-wrap: wrap; gap: var(--space-xs); margin-top: var(--space-xs);">
              ${analysis.concerns.map(c => `<span class="tag tag-concern">${c}</span>`).join('')}
            </div>
          </div>
          
          <div>
            <label style="font-size: var(--font-body-sm); color: var(--charcoal-light);">CONFIDENCE</label>
            <div style="background: var(--warm-ivory); height: 8px; border-radius: 4px; margin-top: var(--space-xs);">
              <div style="width: ${analysis.confidence}%; height: 100%; background: var(--sage-green); border-radius: 4px;"></div>
            </div>
            <span style="font-size: var(--font-body-sm); color: var(--charcoal-light);">${analysis.confidence}%</span>
          </div>
        </div>
      </div>
      
      <div style="padding: var(--space-md); background: var(--warm-ivory); border-radius: var(--radius-sm); margin-bottom: var(--space-lg); font-size: var(--font-body-sm);">
        ${getAnalysisExplanation(analysis)}
      </div>
      
      <div style="display: flex; gap: var(--space-md);">
        <button class="btn btn-large" style="flex: 1;" id="useAIResults">✅ Use Results</button>
        <button class="btn btn-outline btn-large" style="flex: 1;" onclick="this.closest('.modal-overlay').remove()">Close</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  
  // Use AI results
  modal.querySelector('#useAIResults').addEventListener('click', () => {
    const query = `${analysis.skinType} skin, ${analysis.concerns.join(', ')}`;
    const promptInput = document.getElementById('skinPrompt');
    if (promptInput) {
      promptInput.value = query;
    }
    modal.remove();
    handleFindMatches();
  });
  
  // Close on background click
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
}

// ═══════════════════════════════════════════════════════════════
// FEATURE: PRODUCT CARDS
// ═══════════════════════════════════════════════════════════════

function createProductCard(product, userInput = null) {
  const card = document.createElement('div');
  card.className = 'product-card';
  
  const matchBadge = product.matchScore 
    ? `<div class="match-badge">🔥 ${product.matchScore}% Match</div>` 
    : '';
  
  const skinTypeTags = (product.skinTypes || [])
    .slice(0, 3)
    .map(t => `<span class="tag">${t}</span>`)
    .join('');
  
  const concernTags = (product.concerns || [])
    .slice(0, 2)
    .map(c => `<span class="tag tag-concern">${c}</span>`)
    .join('');
  
  const strengthTag = product.strengthLevel 
    ? `<span class="tag tag-strength">${product.strengthLevel}</span>` 
    : '';
  
  let explanation = '';
  if (userInput && product.matchScore) {
    const reasons = getMatchExplanation(product, userInput, product.matchScore);
    if (reasons.length > 0) {
      explanation = `
        <div style="margin-top: var(--space-md); padding: var(--space-sm); background-color: var(--sage-light); border-radius: var(--radius-sm);">
          <p style="font-size: var(--font-body-sm); color: var(--sage-dark); margin: 0;">
            ✨ ${reasons.join(' • ')}
          </p>
        </div>
      `;
    }
  }
  
  card.innerHTML = `
    ${matchBadge}
    
    <img src="${product.imageUrl || 'https://via.placeholder.com/400x350/A8C3B0/FFFFFF?text=Product'}" 
         alt="${product.name}" 
         class="product-image"
         onerror="this.src='https://via.placeholder.com/400x350/A8C3B0/FFFFFF?text=No+Image'">
    
    <div class="product-content">
      <div class="product-brand">${product.brand || 'Brand'}</div>
      <h3 class="product-name">${product.name}</h3>
      <div class="product-price">R ${parseFloat(product.price || 0).toFixed(2)}</div>
      
      <div class="product-tags">
        ${skinTypeTags}
        ${concernTags}
        ${strengthTag}
      </div>
      
      ${explanation}
      
      <div style="display: flex; gap: var(--space-sm); margin-top: var(--space-md);">
        <button class="btn" style="flex: 1;" onclick="window.location.href='/src/pages/product-detail.html?id=${product.id}'">
          View Details
        </button>
        <button class="btn btn-outline" data-product-id="${product.id}" title="Add to Cart">
          🛒
        </button>
      </div>
    </div>
  `;
  
  // Attach cart button handler properly
  const cartBtn = card.querySelector('.btn-outline');
  if (cartBtn) {
    cartBtn.addEventListener('click', () => handleAddToCart(product.id));
  }
  
  return card;
}

async function handleAddToCart(productId) {
  try {
    const result = await getProductById(productId);
    
    if (!result.success) {
      showNotification('Error adding to cart', 'error');
      return;
    }
    
    const cartResult = addToCart(result.product);
    
    if (cartResult.success) {
      const action = cartResult.action === 'updated' ? 'Updated' : 'Added';
      showNotification(`${action} ${result.product.name}!`, 'success');
    }
  } catch (error) {
    console.error('❌ Add to cart error:', error);
    showNotification('Error adding to cart', 'error');
  }
}

// ═══════════════════════════════════════════════════════════════
// FEATURE: TRENDING PRODUCTS
// ═══════════════════════════════════════════════════════════════

async function loadTrendingProducts() {
  const trendingGrid = document.getElementById('trendingGrid');
  if (!trendingGrid) return;

  try {
    const result = await getAllProducts();
    
    if (!result.success) {
      console.warn('⚠️ Failed to load trending products');
      return;
    }
    
    const trending = result.products
      .sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0))
      .slice(0, 4);
    
    trendingGrid.innerHTML = '';
    
    trending.forEach(product => {
      const card = createProductCard(product);
      trendingGrid.appendChild(card);
    });
    
    console.log(`✅ Loaded ${trending.length} trending products`);
    
  } catch (error) {
    console.error('❌ Trending products error:', error);
    // Don't show error to user - trending is non-critical
  }
}

// ═══════════════════════════════════════════════════════════════
// UI UTILITIES
// ═══════════════════════════════════════════════════════════════

function showLoader(show) {
  const loader = document.getElementById('loader');
  if (loader) {
    loader.style.display = show ? 'block' : 'none';
  }
}

function showNotification(message, type = 'info') {
  // Remove existing notifications
  document.querySelectorAll('.notification').forEach(n => n.remove());
  
  const colors = {
    success: '#A8C3B0',
    error: '#C62828',
    warning: '#E65100',
    info: '#3A3A3A'
  };
  
  const notification = document.createElement('div');
  notification.className = 'notification';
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
    max-width: 400px;
    animation: slideIn 0.3s ease-out;
    font-size: 0.9rem;
  `;
  notification.textContent = message;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease-out';
    setTimeout(() => notification.remove(), 300);
  }, 4000);
}

// Add animations
if (!document.getElementById('notification-styles')) {
  const style = document.createElement('style');
  style.id = 'notification-styles';
  style.textContent = `
    @keyframes slideIn {
      from { transform: translateX(400px); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
      from { transform: translateX(0); opacity: 1; }
      to { transform: translateX(400px); opacity: 0; }
    }
  `;
  document.head.appendChild(style);
}

console.log('✅ main.js loaded');
