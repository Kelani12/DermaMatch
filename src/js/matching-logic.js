/**
 * 🧠 DERMAMATCH SMART MATCHING ENGINE
 * 
 * This is the core intelligence that makes DermaMatch special.
 * It scores products based on user's skin needs.
 */

// Calculate Match Score for a single product
export function calculateMatchScore(product, userInput) {
  let score = 0;
  const maxScore = 100;
  
  // Extract user preferences
  const { skinType, concerns, budget, sensitivity, keywords } = userInput;
  
  // === SKIN TYPE MATCH (30 points) ===
  if (skinType && product.skinTypes && product.skinTypes.length > 0) {
    const productSkinTypes = product.skinTypes.map(t => t.toLowerCase());
    if (productSkinTypes.includes(skinType.toLowerCase())) {
      score += 30;
    } else if (productSkinTypes.includes('all')) {
      score += 15; // Universal products get partial credit
    }
  }
  
  // === CONCERN MATCH (40 points total) ===
  if (concerns && concerns.length > 0 && product.concerns && product.concerns.length > 0) {
    const productConcerns = product.concerns.map(c => c.toLowerCase());
    const matchedConcerns = concerns.filter(concern => 
      productConcerns.some(pc => 
        pc.includes(concern.toLowerCase()) || 
        concern.toLowerCase().includes(pc)
      )
    );
    
    // Give points based on how many concerns match
    const concernScore = (matchedConcerns.length / concerns.length) * 40;
    score += concernScore;
  }
  
  // === BUDGET MATCH (20 points) ===
  if (budget && product.price) {
    if (product.price <= budget) {
      // Full points if within budget
      score += 20;
    } else {
      // Partial points if slightly over budget (within 20%)
      const overageRatio = (product.price - budget) / budget;
      if (overageRatio <= 0.2) {
        score += 10;
      }
    }
  } else if (!budget) {
    // If no budget specified, give some points
    score += 10;
  }
  
  // === SENSITIVITY MATCH (10 points) ===
  if (product.strengthLevel) {
    if (sensitivity === 'high' && product.strengthLevel === 'mild') {
      score += 10;
    } else if (sensitivity === 'medium' && ['mild', 'moderate'].includes(product.strengthLevel)) {
      score += 8;
    } else if (sensitivity === 'low') {
      score += 5;
    }
  }
  
  // === INGREDIENT KEYWORD MATCH (10 points) ===
  if (keywords && keywords.length > 0 && product.ingredients) {
    const productIngredients = product.ingredients.map(i => i.toLowerCase());
    const keywordMatches = keywords.filter(keyword =>
      productIngredients.some(ingredient => 
        ingredient.includes(keyword.toLowerCase())
      )
    );
    score += (keywordMatches.length / keywords.length) * 10;
  }
  
  // Normalize score to percentage (0-100)
  return Math.round(Math.min(score, maxScore));
}

// Parse user text input to extract preferences
export function parseUserInput(text) {
  const input = text.toLowerCase();
  
  // Initialize result object
  const parsed = {
    skinType: null,
    concerns: [],
    budget: null,
    sensitivity: 'medium',
    keywords: []
  };
  
  // === DETECT SKIN TYPE ===
  if (input.includes('oily')) parsed.skinType = 'oily';
  else if (input.includes('dry')) parsed.skinType = 'dry';
  else if (input.includes('combination') || input.includes('combo')) parsed.skinType = 'combination';
  else if (input.includes('sensitive')) parsed.skinType = 'sensitive';
  else if (input.includes('normal')) parsed.skinType = 'normal';
  
  // === DETECT CONCERNS ===
  const concernKeywords = {
    'acne': ['acne', 'pimple', 'breakout', 'blemish', 'spot'],
    'dark-marks': ['dark mark', 'dark spot', 'hyperpigmentation', 'discoloration', 'pigment'],
    'aging': ['aging', 'ageing', 'wrinkle', 'fine line', 'anti-aging', 'antiaging'],
    'redness': ['redness', 'red', 'irritation', 'inflammation'],
    'dryness': ['dryness', 'dry', 'flaky', 'dehydrated'],
    'dullness': ['dull', 'glow', 'radiance', 'brightening', 'bright']
  };
  
  for (const [concern, keywords] of Object.entries(concernKeywords)) {
    if (keywords.some(keyword => input.includes(keyword))) {
      parsed.concerns.push(concern);
    }
  }
  
  // === DETECT BUDGET ===
  // Match patterns like: "R800", "budget 800", "800 rand"
  const budgetMatch = input.match(/r\s*(\d+)/i) || 
                      input.match(/budget\s*(\d+)/i) || 
                      input.match(/(\d+)\s*rand/i);
  if (budgetMatch) {
    parsed.budget = parseInt(budgetMatch[1]);
  }
  
  // === DETECT SENSITIVITY ===
  if (input.includes('very sensitive') || input.includes('highly sensitive')) {
    parsed.sensitivity = 'high';
  } else if (input.includes('not sensitive')) {
    parsed.sensitivity = 'low';
  }
  
  // === EXTRACT INGREDIENT KEYWORDS ===
  const ingredientKeywords = [
    'hyaluronic acid', 'vitamin c', 'niacinamide', 'retinol',
    'salicylic acid', 'glycolic acid', 'peptide', 'ceramide',
    'spf', 'sunscreen', 'natural', 'organic'
  ];
  
  ingredientKeywords.forEach(keyword => {
    if (input.includes(keyword)) {
      parsed.keywords.push(keyword);
    }
  });
  
  console.log('✅ Parsed user input:', parsed);
  return parsed;
}

// Rank products by match score
export function rankProducts(products, userInput) {
  if (!products || products.length === 0) {
    console.warn('⚠️ No products to rank');
    return [];
  }
  
  // Calculate scores for all products
  const scoredProducts = products.map(product => ({
    ...product,
    matchScore: calculateMatchScore(product, userInput)
  }));
  
  // Sort by match score (highest first)
  scoredProducts.sort((a, b) => b.matchScore - a.matchScore);
  
  console.log(`✅ Ranked ${scoredProducts.length} products`);
  return scoredProducts;
}

// Get match explanation
export function getMatchExplanation(product, userInput, score) {
  const reasons = [];
  
  if (userInput.skinType && product.skinTypes && product.skinTypes.includes(userInput.skinType)) {
    reasons.push(`Perfect for ${userInput.skinType} skin`);
  }
  
  if (userInput.concerns && product.concerns) {
    const matches = userInput.concerns.filter(c => 
      product.concerns.some(pc => pc.toLowerCase().includes(c.toLowerCase()))
    );
    if (matches.length > 0) {
      reasons.push(`Targets ${matches.join(', ')}`);
    }
  }
  
  if (userInput.budget && product.price <= userInput.budget) {
    reasons.push('Within your budget');
  }
  
  if (userInput.sensitivity === 'high' && product.strengthLevel === 'mild') {
    reasons.push('Gentle formula for sensitive skin');
  }
  
  return reasons;
}

console.log('✅ matching-logic.js loaded');
