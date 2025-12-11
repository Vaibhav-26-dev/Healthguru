export interface UserProfile {
  goal: 'weight-loss' | 'weight-gain' | 'maintain' | 'muscle-build';
  restrictions: string;
  lifestyle: string;
}

export interface Meal {
  name: string;
  description: string;
  calories: number;
}

export interface DayPlan {
  day: string;
  breakfast: Meal;
  lunch: Meal;
  dinner: Meal;
  snack: Meal;
}

export interface ShoppingItem {
  item: string;
  category: string;
  estimatedPrice: number;
}

export interface GeneratedPlan {
  weeklyPlan: DayPlan[];
  shoppingList: ShoppingItem[];
  totalEstimatedCost: number;
  tips: string[];
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  image?: string;
  timestamp: number;
}

export interface StoreLocation {
  name: string;
  address: string;
  rating?: string;
  uri?: string;
}
