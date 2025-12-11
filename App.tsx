import React, { useState, useEffect } from 'react';
import { 
  Utensils, 
  ShoppingCart, 
  MapPin, 
  Leaf, 
  Search, 
  ChevronRight,
  TrendingUp,
  BrainCircuit,
  Zap,
  Loader2
} from 'lucide-react';
import { UserProfile, GeneratedPlan, StoreLocation } from './types';
import { generateDietPlan, getQuickTip, findGroceryStores, checkFoodTrends } from './services/geminiService';
import LiveAssistant from './components/LiveAssistant';
import ChatInterface from './components/ChatInterface';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'plan' | 'chat' | 'stores'>('plan');
  
  // Plan State
  const [profile, setProfile] = useState<UserProfile>({
    goal: 'weight-loss',
    restrictions: '',
    lifestyle: 'active'
  });
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Grounding & Helper State
  const [stores, setStores] = useState<StoreLocation[]>([]);
  const [storesLoading, setStoresLoading] = useState(false);
  const [quickTip, setQuickTip] = useState<string>('');
  const [trendInfo, setTrendInfo] = useState<string>('');
  
  // Effects for quick content
  useEffect(() => {
    getQuickTip('healthy snacks').then(setQuickTip);
  }, []);

  const handleGeneratePlan = async () => {
    setIsGenerating(true);
    try {
      const result = await generateDietPlan(profile);
      setPlan(result);
      
      // Auto-trigger trend check for first item
      if (result.shoppingList.length > 0) {
        checkFoodTrends(result.shoppingList[0].item).then(setTrendInfo);
      }
    } catch (error) {
      console.error(error);
      alert("Failed to generate plan. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleFindStores = async () => {
    if (!navigator.geolocation) {
        alert("Geolocation is not supported by your browser");
        return;
    }
    setStoresLoading(true);
    navigator.geolocation.getCurrentPosition(async (position) => {
        try {
            const results = await findGroceryStores(position.coords.latitude, position.coords.longitude);
            setStores(results);
        } catch (e) {
            console.error(e);
        } finally {
            setStoresLoading(false);
        }
    }, () => {
        alert("Unable to retrieve your location");
        setStoresLoading(false);
    });
  };

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center text-white">
              <Leaf size={20} />
            </div>
            <h1 className="text-xl font-bold text-slate-800">Healthguru</h1>
          </div>
          <div className="flex gap-4">
             <button 
               onClick={() => setActiveTab('plan')}
               className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${activeTab === 'plan' ? 'bg-green-100 text-green-700' : 'text-slate-600 hover:bg-slate-50'}`}
             >
               Planner
             </button>
             <button 
               onClick={() => setActiveTab('chat')}
               className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${activeTab === 'chat' ? 'bg-green-100 text-green-700' : 'text-slate-600 hover:bg-slate-50'}`}
             >
               Assistant
             </button>
             <button 
               onClick={() => { setActiveTab('stores'); handleFindStores(); }}
               className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${activeTab === 'stores' ? 'bg-green-100 text-green-700' : 'text-slate-600 hover:bg-slate-50'}`}
             >
               Local Stores
             </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 py-8">
        
        {/* Quick Tip Banner (Flash Lite) */}
        {quickTip && (
           <div className="mb-8 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-xl p-4 text-white shadow-lg flex items-center gap-3 animate-fade-in">
              <Zap className="flex-shrink-0 text-yellow-300" />
              <div>
                 <p className="text-xs font-semibold text-blue-100 uppercase tracking-wide">Daily Fast Tip (Flash-Lite)</p>
                 <p className="font-medium">{quickTip}</p>
              </div>
           </div>
        )}

        {activeTab === 'plan' && (
          <div className="grid lg:grid-cols-12 gap-8">
            {/* Left: Input Form */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <BrainCircuit className="text-purple-500" size={20}/>
                  Diet Parameters
                </h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Your Goal</label>
                    <select 
                      value={profile.goal}
                      onChange={(e) => setProfile({...profile, goal: e.target.value as any})}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none"
                    >
                      <option value="weight-loss">Weight Loss</option>
                      <option value="weight-gain">Weight Gain</option>
                      <option value="muscle-build">Build Muscle</option>
                      <option value="maintain">Maintain Health</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Restrictions (Optional)</label>
                    <input 
                      type="text" 
                      value={profile.restrictions}
                      onChange={(e) => setProfile({...profile, restrictions: e.target.value})}
                      placeholder="e.g. Vegan, No Nuts, Keto"
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Lifestyle</label>
                    <textarea 
                      value={profile.lifestyle}
                      onChange={(e) => setProfile({...profile, lifestyle: e.target.value})}
                      placeholder="e.g. Sedentary job, workout 3x a week, love italian food"
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-green-500 outline-none h-24 resize-none"
                    />
                  </div>
                  <button 
                    onClick={handleGeneratePlan}
                    disabled={isGenerating}
                    className="w-full py-3 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg shadow-md transition-all flex justify-center items-center gap-2"
                  >
                    {isGenerating ? <Loader2 className="animate-spin" /> : <BrainCircuit size={18} />}
                    {isGenerating ? 'Thinking (Deep)...' : 'Generate Smart Plan'}
                  </button>
                  <p className="text-xs text-center text-slate-400 mt-2">
                    Powered by Gemini 3 Pro (Thinking Mode)
                  </p>
                </div>
              </div>

              {/* Cost Trend Widget (Search Grounding) */}
              {trendInfo && (
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                  <h3 className="text-sm font-bold text-slate-800 mb-2 flex items-center gap-2">
                    <Search size={16} className="text-blue-500"/> Market Intelligence
                  </h3>
                  <p className="text-sm text-slate-600">{trendInfo}</p>
                  <p className="text-xs text-slate-400 mt-2">Source: Google Search Grounding</p>
                </div>
              )}
            </div>

            {/* Right: Output */}
            <div className="lg:col-span-8">
              {!plan && !isGenerating && (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 rounded-2xl p-12">
                  <Utensils size={48} className="mb-4 opacity-50" />
                  <p className="text-lg font-medium">Ready to plan your week</p>
                  <p className="text-sm">Enter your details to generate a custom meal plan.</p>
                </div>
              )}

              {isGenerating && (
                 <div className="h-full flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-2xl p-12">
                    <div className="relative">
                      <div className="w-16 h-16 border-4 border-green-200 border-t-green-600 rounded-full animate-spin"></div>
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                         <BrainCircuit size={24} className="text-green-600" />
                      </div>
                    </div>
                    <p className="mt-6 text-slate-600 font-medium">Gemini is thinking deeply about your macros...</p>
                 </div>
              )}

              {plan && !isGenerating && (
                <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
                  {/* Stats Row */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-green-100 flex items-center gap-4">
                      <div className="w-12 h-12 bg-green-50 rounded-full flex items-center justify-center text-green-600">
                        <ShoppingCart size={24} />
                      </div>
                      <div>
                        <p className="text-sm text-slate-500">Est. Weekly Cost</p>
                        <p className="text-2xl font-bold text-slate-800">${plan.totalEstimatedCost}</p>
                      </div>
                    </div>
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-blue-100 flex items-center gap-4">
                      <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center text-blue-600">
                        <TrendingUp size={24} />
                      </div>
                      <div>
                         <p className="text-sm text-slate-500">Focus</p>
                         <p className="text-lg font-bold text-slate-800 capitalize">{profile.goal.replace('-', ' ')}</p>
                      </div>
                    </div>
                  </div>

                  {/* Meal Plan List */}
                  <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                      <h3 className="font-bold text-slate-700">Weekly Schedule</h3>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {plan.weeklyPlan.map((day, idx) => (
                        <div key={idx} className="p-4 hover:bg-slate-50 transition-colors">
                          <div className="flex items-start gap-4">
                             <div className="w-20 pt-1 font-bold text-slate-500 uppercase text-sm tracking-wider">{day.day}</div>
                             <div className="flex-1 grid md:grid-cols-2 gap-4">
                                <MealItem label="Breakfast" meal={day.breakfast} />
                                <MealItem label="Lunch" meal={day.lunch} />
                                <MealItem label="Dinner" meal={day.dinner} />
                                <MealItem label="Snack" meal={day.snack} />
                             </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Shopping List */}
                  <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                     <div className="p-4 border-b border-slate-100 bg-slate-50">
                        <h3 className="font-bold text-slate-700">Smart Shopping List</h3>
                     </div>
                     <div className="p-4 grid md:grid-cols-2 gap-x-8 gap-y-2">
                        {plan.shoppingList.map((item, idx) => (
                          <div key={idx} className="flex justify-between items-center py-2 border-b border-dashed border-slate-100 last:border-0">
                             <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-green-400"></div>
                                <span className="text-slate-700">{item.item}</span>
                                <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full">{item.category}</span>
                             </div>
                             <span className="text-sm font-medium text-slate-500">${item.estimatedPrice}</span>
                          </div>
                        ))}
                     </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="max-w-3xl mx-auto">
             <div className="mb-6 text-center">
               <h2 className="text-2xl font-bold text-slate-800 mb-2">AI Nutrition Assistant</h2>
               <p className="text-slate-500">Powered by Gemini 3 Pro - Ask questions or upload food photos.</p>
             </div>
             <ChatInterface />
          </div>
        )}

        {activeTab === 'stores' && (
           <div className="max-w-4xl mx-auto">
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 text-center mb-8">
                 <MapPin size={40} className="mx-auto text-green-600 mb-4" />
                 <h2 className="text-2xl font-bold text-slate-800 mb-2">Find Quality Ingredients</h2>
                 <p className="text-slate-500 mb-6">Using Google Maps Grounding to find high-rated organic stores near you.</p>
                 
                 <button 
                    onClick={handleFindStores}
                    className="px-6 py-2 bg-blue-600 text-white rounded-full font-medium hover:bg-blue-700 transition-colors"
                 >
                    Refresh Location
                 </button>
              </div>

              {storesLoading ? (
                 <div className="flex justify-center py-12">
                    <Loader2 className="animate-spin text-slate-400" size={32} />
                 </div>
              ) : (
                 <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {stores.map((store, idx) => (
                       <a key={idx} href={store.uri} target="_blank" rel="noopener noreferrer" className="block group">
                          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 h-full hover:shadow-md transition-shadow">
                             <div className="flex items-start justify-between mb-2">
                                <h3 className="font-bold text-slate-800 group-hover:text-blue-600 transition-colors">{store.name}</h3>
                                <div className="p-2 bg-green-50 text-green-600 rounded-lg">
                                   <MapPin size={18} />
                                </div>
                             </div>
                             <p className="text-sm text-slate-500 mb-4">{store.address}</p>
                             <div className="text-xs font-semibold text-blue-600 flex items-center gap-1">
                                View on Maps <ChevronRight size={12} />
                             </div>
                          </div>
                       </a>
                    ))}
                    {stores.length === 0 && !storesLoading && (
                       <p className="col-span-full text-center text-slate-400">Click 'Refresh Location' to find stores.</p>
                    )}
                 </div>
              )}
           </div>
        )}

      </main>

      <LiveAssistant onClose={() => {}} />
    </div>
  );
};

const MealItem = ({ label, meal }: { label: string, meal: any }) => (
  <div className="mb-2 last:mb-0">
    <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-1">{label}</p>
    <p className="font-medium text-slate-800 text-sm">{meal.name}</p>
    <p className="text-xs text-slate-500 line-clamp-1">{meal.description}</p>
    <p className="text-xs text-green-600 mt-0.5">{meal.calories} kcal</p>
  </div>
);

export default App;
