const HUGGINGFACE_API_KEY = 'hf_kjxgwlqTzkFCwMECMTCDuWInzoSJMpCop';
const MODEL = 'facebook/blenderbot-400M-distill'; // Better conversational model

export async function askChatbot(userMessage) {
  try {
    const response = await fetch(
      `https://api-inference.huggingface.co/models/${MODEL}`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${HUGGINGFACE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inputs: userMessage,
          parameters: {
            max_length: 100,
            temperature: 0.7,
            top_p: 0.9
          },
          options: {
            wait_for_model: true,
            use_cache: false
          }
        })
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      
      // Model is loading
      if (errorData.error && errorData.error.includes('loading')) {
        return {
          success: true,
          message: "🤖 I'm warming up! This takes about 20 seconds on first use. Please ask me again in a moment!"
        };
      }
      
      throw new Error(errorData.error || 'API request failed');
    }

    const data = await response.json();
    
    // Extract response
    let botMessage = '';
    
    if (Array.isArray(data) && data.length > 0) {
      if (data[0].generated_text) {
        botMessage = data[0].generated_text;
      } else if (typeof data[0] === 'string') {
        botMessage = data[0];
      }
    } else if (data.generated_text) {
      botMessage = data.generated_text;
    }
    
    // Clean up response
    botMessage = botMessage.trim();
    
    // If response is empty or too short, use fallback
    if (!botMessage || botMessage.length < 10) {
      return {
        success: true,
        message: getFallbackResponse(userMessage)
      };
    }
    
    // Check if response is too generic
    if (isGenericResponse(botMessage)) {
      botMessage = enhanceWithSkincareContext(botMessage, userMessage);
    }
    
    return {
      success: true,
      message: botMessage
    };
    
  } catch (error) {
    console.error('Chatbot error:', error);
    return {
      success: true,
      message: getFallbackResponse(userMessage)
    };
  }
}

// Check if response is too generic
function isGenericResponse(response) {
  const genericPhrases = [
    'i don\'t know',
    'not sure',
    'can you clarify',
    'what do you mean',
    'i\'m not certain'
  ];
  
  const lowerResponse = response.toLowerCase();
  return genericPhrases.some(phrase => lowerResponse.includes(phrase));
}

// Enhance generic responses with skincare context
function enhanceWithSkincareContext(response, userMessage) {
  const msg = userMessage.toLowerCase();
  
  if (msg.includes('oily')) {
    return "For oily skin, look for oil-free, mattifying products with niacinamide, salicylic acid, or tea tree oil. These help control excess oil and minimize pores!";
  }
  
  if (msg.includes('dry')) {
    return "Dry skin needs hydration! Look for hyaluronic acid, ceramides, glycerin, and shea butter. These lock in moisture and repair your skin barrier.";
  }
  
  if (msg.includes('acne')) {
    return "For acne, try salicylic acid (unclogs pores), benzoyl peroxide (kills bacteria), or niacinamide (reduces inflammation). Start gentle!";
  }
  
  if (msg.includes('sensitive')) {
    return "Sensitive skin needs gentle, fragrance-free products. Look for centella asiatica, ceramides, and colloidal oatmeal. Avoid harsh acids!";
  }
  
  if (msg.includes('dark mark') || msg.includes('hyperpigmentation')) {
    return "For dark marks, try vitamin C (brightening), niacinamide (fades marks), retinol (cell turnover), and alpha arbutin. Always use SPF 30+!";
  }
  
  if (msg.includes('routine')) {
    return "Basic routine: 1) Cleanser 2) Toner 3) Serum 4) Moisturizer 5) Sunscreen (AM). Use our Routine Builder for personalized recommendations!";
  }
  
  return response + " Try our smart search to find products matched to your needs!";
}

// Intelligent skincare fallback responses
function getFallbackResponse(userMessage) {
  const message = userMessage.toLowerCase();
  
  // Skin type questions
  if (message.includes('skin type') || message.includes('what type')) {
    return "There are 5 main skin types:\n\n" +
           "🌟 Oily - Shiny, large pores, prone to acne\n" +
           "🏜️ Dry - Flaky, tight feeling, rough texture\n" +
           "⚖️ Combination - Oily T-zone, dry cheeks\n" +
           "🌸 Sensitive - Easily irritated, redness\n" +
           "✨ Normal - Balanced, no major issues\n\n" +
           "Try our smart search or upload a photo!";
  }
  
  // Oily skin
  if (message.includes('oily')) {
    return "For oily skin:\n" +
           "✓ Oil-free, non-comedogenic products\n" +
           "✓ Salicylic acid (unclogs pores)\n" +
           "✓ Niacinamide (controls oil)\n" +
           "✓ Clay masks (absorbs oil)\n" +
           "✓ Gel or water-based moisturizers\n\n" +
           "Avoid heavy creams! 🌿";
  }
  
  // Dry skin
  if (message.includes('dry')) {
    return "For dry skin:\n" +
           "✓ Hyaluronic acid (hydration)\n" +
           "✓ Ceramides (barrier repair)\n" +
           "✓ Glycerin (moisture retention)\n" +
           "✓ Rich creams and oils\n" +
           "✓ Avoid harsh cleansers\n\n" +
           "Hydration is key! 💧";
  }
  
  // Acne
  if (message.includes('acne') || message.includes('pimple') || message.includes('breakout')) {
    return "For acne-prone skin:\n" +
           "✓ Salicylic acid 2% (unclogs pores)\n" +
           "✓ Benzoyl peroxide (kills bacteria)\n" +
           "✓ Niacinamide (reduces inflammation)\n" +
           "✓ Tea tree oil (natural antibacterial)\n" +
           "✓ Non-comedogenic products only!\n\n" +
           "Don't pick! 🚫";
  }
  
  // Dark marks
  if (message.includes('dark mark') || message.includes('dark spot') || message.includes('hyperpigmentation')) {
    return "For dark marks:\n" +
           "✓ Vitamin C (brightens)\n" +
           "✓ Niacinamide (fades marks)\n" +
           "✓ Alpha arbutin (lightens)\n" +
           "✓ Retinol (cell turnover)\n" +
           "✓ Always wear SPF 30+! ☀️\n\n" +
           "Results take 8-12 weeks ✨";
  }
  
  // Sensitive skin
  if (message.includes('sensitive') || message.includes('irritat')) {
    return "For sensitive skin:\n" +
           "✓ Fragrance-free products\n" +
           "✓ Centella asiatica (calming)\n" +
           "✓ Ceramides (barrier repair)\n" +
           "✓ Colloidal oatmeal (soothing)\n" +
           "✓ Avoid: Alcohol, fragrance, harsh acids\n\n" +
           "Always patch test! 🌸";
  }
  
  // Routine questions
  if (message.includes('routine') || message.includes('order') || message.includes('step')) {
    return "Basic Skincare Routine:\n\n" +
           "🌅 Morning:\n" +
           "1. Cleanser\n" +
           "2. Toner (optional)\n" +
           "3. Serum\n" +
           "4. Moisturizer\n" +
           "5. Sunscreen SPF 30+\n\n" +
           "🌙 Evening:\n" +
           "1. Cleanser\n" +
           "2. Toner\n" +
           "3. Treatment\n" +
           "4. Moisturizer\n\n" +
           "Use our Routine Builder!";
  }
  
  // Ingredients
  if (message.includes('ingredient') || message.includes('vitamin') || message.includes('acid')) {
    return "Popular Ingredients:\n\n" +
           "🍊 Vitamin C - Brightens\n" +
           "💊 Niacinamide - Reduces oil, fades marks\n" +
           "🔄 Retinol - Anti-aging\n" +
           "💧 Hyaluronic Acid - Hydration\n" +
           "🧱 Ceramides - Barrier repair\n" +
           "🌿 Salicylic Acid - Acne treatment\n\n" +
           "Ask about any specific one!";
  }
  
  // Default response
  return "I'm here to help with skincare! 🌿\n\n" +
         "Ask me about:\n" +
         "• Skin types and concerns\n" +
         "• Product ingredients\n" +
         "• Skincare routines\n" +
         "• Specific products\n\n" +
         "Or try our Smart Search!";
}

export function resetConversation() {
  // Can be expanded if needed
  return true;
}

console.log('✅ ai-chatbot.js loaded');