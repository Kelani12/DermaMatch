// Simplified Skin Analysis AI (No TensorFlow required)
// Uses image brightness and color analysis

let isInitialized = false;

// Initialize the AI (simplified version)
export async function initializeSkinAnalysisAI() {
  try {
    console.log('🤖 Initializing skin analysis...');
    isInitialized = true;
    console.log('✅ Skin analysis ready!');
    return true;
  } catch (error) {
    console.error('❌ Failed to initialize:', error);
    return false;
  }
}

// Analyze skin image
export async function analyzeSkinImage(imageFile) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = async (e) => {
      try {
        // Create image element
        const img = new Image();
        img.src = e.target.result;
        
        img.onload = () => {
          // Analyze image using canvas
          const analysis = analyzeImageData(img);
          
          resolve({
            success: true,
            analysis: analysis,
            preview: e.target.result
          });
        };
        
        img.onerror = () => {
          reject({ success: false, error: 'Failed to load image' });
        };
      } catch (error) {
        reject({ success: false, error: error.message });
      }
    };
    
    reader.onerror = () => {
      reject({ success: false, error: 'Failed to read file' });
    };
    
    reader.readAsDataURL(imageFile);
  });
}

// Analyze image data using canvas
function analyzeImageData(img) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = img.width;
  canvas.height = img.height;
  ctx.drawImage(img, 0, 0);
  
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  
  let totalBrightness = 0;
  let totalRedness = 0;
  let totalOiliness = 0;
  let pixelCount = 0;
  
  // Sample every 10th pixel for performance
  for (let i = 0; i < data.length; i += 40) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    
    // Calculate brightness
    const brightness = (r + g + b) / 3;
    totalBrightness += brightness;
    
    // Calculate redness (inflammation indicator)
    const redness = r - ((g + b) / 2);
    totalRedness += redness;
    
    // Calculate "oiliness" (darker/shinier areas)
    const oiliness = 255 - brightness;
    totalOiliness += oiliness;
    
    pixelCount++;
  }
  
  const avgBrightness = totalBrightness / pixelCount;
  const avgRedness = totalRedness / pixelCount;
  const avgOiliness = totalOiliness / pixelCount;
  
  // Determine skin type based on analysis
  let skinType = 'normal';
  
  if (avgOiliness > 140) {
    skinType = 'oily';
  } else if (avgBrightness > 180) {
    skinType = 'dry';
  } else if (avgOiliness > 100 && avgBrightness > 140) {
    skinType = 'combination';
  } else if (avgRedness > 20) {
    skinType = 'sensitive';
  }
  
  // Determine concerns
  const concerns = [];
  
  if (avgRedness > 15) {
    concerns.push('redness');
    concerns.push('sensitivity');
  }
  
  if (avgBrightness < 120) {
    concerns.push('dark-marks');
  }
  
  if (avgOiliness > 140) {
    concerns.push('acne');
  }
  
  if (avgBrightness > 160 && avgRedness < 10) {
    concerns.push('dryness');
  }
  
  // Calculate confidence (how clear the analysis is)
  const confidence = Math.min(95, Math.max(65, 
    100 - (Math.abs(140 - avgBrightness) / 2) - (avgRedness / 3)
  ));
  
  return {
    skinType: skinType,
    concerns: concerns.length > 0 ? concerns : ['general-care'],
    confidence: Math.round(confidence),
    technicalDetails: {
      avgBrightness: Math.round(avgBrightness),
      avgRedness: Math.round(avgRedness),
      avgOiliness: Math.round(avgOiliness)
    }
  };
}

// Get friendly explanation
export function getAnalysisExplanation(analysis) {
  const explanations = {
    oily: "Your skin appears to have a shinier surface, which typically indicates oily skin. We recommend oil-control and mattifying products.",
    dry: "Your skin appears lighter/brighter, which may indicate dryness. Hydrating and moisturizing products would be beneficial.",
    combination: "Your skin shows mixed characteristics. Combination skin products that balance oil and moisture would work well.",
    normal: "Your skin appears balanced. Maintenance and prevention products are ideal.",
    sensitive: "We detected some redness, suggesting sensitivity. Gentle, fragrance-free products are recommended."
  };
  
  const concernExplanations = {
    acne: "Signs of blemishes detected. Acne-fighting ingredients like salicylic acid may help.",
    redness: "Redness detected. Anti-inflammatory and calming ingredients are recommended.",
    'dark-marks': "Uneven tone detected. Brightening ingredients like vitamin C may help.",
    sensitivity: "Possible sensitivity detected. Stick to gentle, hypoallergenic products.",
    dryness: "Dryness indicators detected. Focus on hydrating and moisturizing products.",
    'general-care': "Maintain your skin health with a balanced routine."
  };
  
  let explanation = explanations[analysis.skinType] || 'Analysis complete.';
  
  if (analysis.concerns && analysis.concerns.length > 0) {
    explanation += '\n\n';
    const uniqueConcerns = [...new Set(analysis.concerns)];
    uniqueConcerns.forEach(concern => {
      if (concernExplanations[concern]) {
        explanation += concernExplanations[concern] + ' ';
      }
    });
  }
  
  return explanation.trim();
}

console.log('✅ ai-skin-analysis.js loaded (simplified version)');
