import { GoogleGenAI, Type } from "@google/genai";
import { UserProfile, GeneratedPlan, StoreLocation } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// 1. Complex Reasoning: Generate Diet Plan (Thinking Mode)
export const generateDietPlan = async (profile: UserProfile): Promise<GeneratedPlan> => {
  const prompt = `
    Create a detailed weekly meal plan and shopping list for a user with the following profile:
    Goal: ${profile.goal}
    Dietary Restrictions: ${profile.restrictions}
    Lifestyle: ${profile.lifestyle}

    Output valid JSON strictly.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-pro-preview",
    contents: prompt,
    config: {
      thinkingConfig: { thinkingBudget: 32768 },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          weeklyPlan: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                day: { type: Type.STRING },
                breakfast: {
                  type: Type.OBJECT,
                  properties: { name: { type: Type.STRING }, description: { type: Type.STRING }, calories: { type: Type.NUMBER } }
                },
                lunch: {
                   type: Type.OBJECT,
                   properties: { name: { type: Type.STRING }, description: { type: Type.STRING }, calories: { type: Type.NUMBER } }
                },
                dinner: {
                   type: Type.OBJECT,
                   properties: { name: { type: Type.STRING }, description: { type: Type.STRING }, calories: { type: Type.NUMBER } }
                },
                snack: {
                   type: Type.OBJECT,
                   properties: { name: { type: Type.STRING }, description: { type: Type.STRING }, calories: { type: Type.NUMBER } }
                }
              }
            }
          },
          shoppingList: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                item: { type: Type.STRING },
                category: { type: Type.STRING },
                estimatedPrice: { type: Type.NUMBER, description: "Estimated cost in USD" }
              }
            }
          },
          totalEstimatedCost: { type: Type.NUMBER },
          tips: { type: Type.ARRAY, items: { type: Type.STRING } }
        }
      }
    }
  });

  if (response.text) {
    return JSON.parse(response.text) as GeneratedPlan;
  }
  throw new Error("Failed to generate plan");
};

// 2. Fast Response: Quick Tips (Flash Lite)
export const getQuickTip = async (topic: string): Promise<string> => {
  const response = await ai.models.generateContent({
    model: "gemini-flash-lite-latest",
    contents: `Give me a one-sentence fast tip about ${topic} related to nutrition.`,
  });
  return response.text || "Stay hydrated!";
};

// 3. Grounding: Find Grocery Stores (Maps)
export const findGroceryStores = async (lat: number, lng: number): Promise<StoreLocation[]> => {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: "Find 3 high-rated organic grocery stores near me.",
    config: {
      tools: [{ googleMaps: {} }],
      toolConfig: {
        retrievalConfig: {
          latLng: {
            latitude: lat,
            longitude: lng
          }
        }
      }
    }
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  const stores: StoreLocation[] = [];

  if (chunks) {
    chunks.forEach((chunk: any) => {
      if (chunk.maps) {
        stores.push({
          name: chunk.maps.title,
          address: chunk.maps.formattedAddress, // or derived from other map fields if available
          uri: chunk.maps.uri
        });
      }
    });
  }
  
  // Fallback if structured chunks are tricky or empty, usually text contains summary
  // Ideally, we parse the text, but groundingChunks is the reliable source for Maps.
  return stores;
};

// 4. Grounding: Verify Prices / Trends (Search)
export const checkFoodTrends = async (query: string): Promise<string> => {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `What is the current average price and availability of ${query}?`,
    config: {
      tools: [{ googleSearch: {} }]
    }
  });
  return response.text || "Could not find current data.";
};

// 5. Multimodal: Analyze Fridge/Food Image (Pro Vision)
export const analyzeFoodImage = async (base64Data: string, mimeType: string): Promise<string> => {
  const response = await ai.models.generateContent({
    model: "gemini-3-pro-preview",
    contents: {
      parts: [
        { inlineData: { data: base64Data, mimeType: mimeType } },
        { text: "Analyze this image. If it's food, estimate calories and healthiness. If it's a fridge, suggest a recipe based on visible ingredients." }
      ]
    }
  });
  return response.text || "I couldn't analyze that image.";
};

// 6. Chat (Pro)
export const sendChatMessage = async (message: string, history: any[] = []): Promise<string> => {
    // Simple chat wrapper
    const chat = ai.chats.create({
        model: 'gemini-3-pro-preview',
        history: history
    });
    const result = await chat.sendMessage({ message });
    return result.text || "";
}
