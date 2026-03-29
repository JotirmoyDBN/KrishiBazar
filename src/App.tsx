/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { onAuthStateChanged, User, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, Timestamp, getDocFromServer } from 'firebase/firestore';
import { auth, db } from './firebase';
import { UserProfile, OperationType, FirestoreErrorInfo } from './types';
import { Toaster, toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LayoutDashboard, 
  Store, 
  User as UserIcon, 
  LogOut, 
  ShieldCheck, 
  PlusCircle, 
  MessageSquare, 
  ShoppingBag,
  Menu,
  X,
  ChevronRight,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { cn } from './lib/utils';

import NIDVerification from './components/NIDVerification';
import ProductListing from './components/ProductListing';
import { collection, query, where, onSnapshot, orderBy, limit, addDoc } from 'firebase/firestore';
import { Product, Order } from './types';
import { format } from 'date-fns';

// --- Context ---

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAuthReady: boolean;
  lang: 'bn' | 'en';
  setLang: (l: 'bn' | 'en') => void;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}

// --- Error Handler ---

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  toast.error(`Database error: ${errInfo.error}`);
  throw new Error(JSON.stringify(errInfo));
}

// --- Components ---

function LoadingScreen() {
  return (
    <div className="fixed inset-0 bg-white flex flex-col items-center justify-center z-50">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
      >
        <Loader2 className="w-12 h-12 text-green-600" />
      </motion.div>
      <p className="mt-4 text-gray-600 font-medium animate-pulse">KrishiBazar is loading...</p>
    </div>
  );
}

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [lang, setLang] = useState<'bn' | 'en'>('bn');

  const refreshProfile = async () => {
    if (!auth.currentUser) {
      setProfile(null);
      return;
    }
    try {
      const docRef = doc(db, 'users', auth.currentUser.uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setProfile({ id: docSnap.id, ...docSnap.data() } as UserProfile);
      } else {
        setProfile(null);
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        await refreshProfile();
      } else {
        setProfile(null);
      }
      setLoading(false);
      setIsAuthReady(true);
    });

    // Test connection
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
          toast.error("Database connection failed. Please check your configuration.");
        }
      }
    };
    testConnection();

    return () => unsubscribe();
  }, []);

  const login = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      toast.success("Successfully logged in!");
    } catch (error) {
      console.error("Login error:", error);
      toast.error("Login failed. Please try again.");
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      toast.success("Logged out successfully.");
    } catch (error) {
      console.error("Logout error:", error);
      toast.error("Logout failed.");
    }
  };

  if (loading) return <LoadingScreen />;

  return (
    <AuthContext.Provider value={{ user, profile, loading, isAuthReady, lang, setLang, login, logout, refreshProfile }}>
      <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
        <Toaster position="top-center" richColors />
        <MainContent />
      </div>
    </AuthContext.Provider>
  );
}

function MainContent() {
  const { user, profile, login, lang, setLang } = useAuth();
  const [view, setView] = useState<'home' | 'marketplace' | 'dashboard' | 'profile' | 'admin'>('home');

  if (!user) {
    return <LandingPage login={login} />;
  }

  if (user && !profile) {
    return <Onboarding />;
  }

  return (
    <div className="flex flex-col h-screen">
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-2">
          <div className="bg-green-600 p-1.5 rounded-lg">
            <ShoppingBag className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-bold text-green-800">KrishiBazar</h1>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
            className="text-xs font-bold bg-gray-100 px-2 py-1 rounded-md text-gray-600"
          >
            {lang === 'bn' ? 'EN' : 'বাংলা'}
          </button>
          {profile?.role === 'admin' && (
            <button 
              onClick={() => setView('admin')}
              className={cn("p-2 rounded-full transition-colors", view === 'admin' ? "bg-green-100 text-green-700" : "text-gray-500 hover:bg-gray-100")}
            >
              <ShieldCheck className="w-6 h-6" />
            </button>
          )}
          <button 
            onClick={() => setView('profile')}
            className={cn("p-2 rounded-full transition-colors", view === 'profile' ? "bg-green-100 text-green-700" : "text-gray-500 hover:bg-gray-100")}
          >
            <UserIcon className="w-6 h-6" />
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto pb-20">
        <AnimatePresence mode="wait">
          {view === 'home' && <Home setView={setView} />}
          {view === 'marketplace' && <Marketplace />}
          {view === 'dashboard' && <Dashboard />}
          {view === 'profile' && <Profile />}
          {view === 'admin' && <AdminPanel />}
        </AnimatePresence>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-6 py-3 flex items-center justify-between z-40">
        <NavButton icon={LayoutDashboard} label="Home" active={view === 'home'} onClick={() => setView('home')} />
        <NavButton icon={Store} label="Market" active={view === 'marketplace'} onClick={() => setView('marketplace')} />
        <NavButton icon={ShoppingBag} label="Orders" active={view === 'dashboard'} onClick={() => setView('dashboard')} />
        {profile?.role === 'farmer' && (
          <NavButton icon={PlusCircle} label="Sell" active={false} onClick={() => { /* Open sell modal */ }} />
        )}
      </nav>
    </div>
  );
}

function NavButton({ icon: Icon, label, active, onClick }: { icon: any, label: string, active: boolean, onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1">
      <Icon className={cn("w-6 h-6 transition-colors", active ? "text-green-600" : "text-gray-400")} />
      <span className={cn("text-[10px] font-medium uppercase tracking-wider", active ? "text-green-600" : "text-gray-400")}>{label}</span>
    </button>
  );
}

// --- Views ---

function LandingPage({ login }: { login: () => void }) {
  return (
    <div className="min-h-screen bg-green-50 flex flex-col items-center justify-center p-6 text-center">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full"
      >
        <div className="bg-green-600 w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-xl shadow-green-200">
          <ShoppingBag className="w-10 h-10 text-white" />
        </div>
        <h1 className="text-4xl font-black text-green-900 mb-4 tracking-tight">KrishiBazar</h1>
        <p className="text-lg text-green-800/70 mb-12 font-medium">
          Direct Farm-to-Buyer Marketplace for Bangladesh. 
          Eliminating syndicates through verified commerce.
        </p>
        
        <div className="space-y-4">
          <button 
            onClick={login}
            className="w-full bg-green-600 text-white py-4 rounded-2xl font-bold text-lg shadow-lg shadow-green-200 hover:bg-green-700 transition-all active:scale-[0.98]"
          >
            Get Started with Google
          </button>
          <p className="text-sm text-green-800/50">
            By signing in, you agree to our Terms and Conditions.
          </p>
        </div>

        <div className="mt-16 grid grid-cols-2 gap-4">
          <div className="bg-white/50 p-4 rounded-2xl border border-green-100">
            <h3 className="font-bold text-green-900 mb-1">For Farmers</h3>
            <p className="text-xs text-green-800/60">Sell directly to wholesale buyers and get fair prices.</p>
          </div>
          <div className="bg-white/50 p-4 rounded-2xl border border-green-100">
            <h3 className="font-bold text-green-900 mb-1">For Buyers</h3>
            <p className="text-xs text-green-800/60">Source fresh produce directly from verified farms.</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function Onboarding() {
  const { user, refreshProfile } = useAuth();
  const [step, setStep] = useState(1);
  const [role, setRole] = useState<'farmer' | 'buyer' | null>(null);
  const [name, setName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!user || !role || !name || !phone) return;
    setSubmitting(true);
    try {
      const profile: UserProfile = {
        id: user.uid,
        full_name: name,
        phone_number: phone,
        role: role,
        verified_status: 'pending',
        created_at: Timestamp.now()
      };
      await setDoc(doc(db, 'users', user.uid), profile);
      await refreshProfile();
      toast.success("Profile created! Please complete NID verification next.");
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'users');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white p-6 flex flex-col">
      <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full">
        {step === 1 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
            <h2 className="text-3xl font-bold text-gray-900 mb-2">Welcome!</h2>
            <p className="text-gray-500 mb-8 text-lg">Choose your role to get started with KrishiBazar.</p>
            
            <div className="grid gap-4">
              <button 
                onClick={() => { setRole('farmer'); setStep(2); }}
                className="p-6 border-2 border-gray-100 rounded-2xl flex items-center gap-4 hover:border-green-500 hover:bg-green-50 transition-all text-left group"
              >
                <div className="bg-green-100 p-3 rounded-xl group-hover:bg-green-600 group-hover:text-white transition-colors">
                  <PlusCircle className="w-8 h-8 text-green-600 group-hover:text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-gray-900">I am a Farmer</h3>
                  <p className="text-sm text-gray-500">I want to sell my crops directly to buyers.</p>
                </div>
              </button>

              <button 
                onClick={() => { setRole('buyer'); setStep(2); }}
                className="p-6 border-2 border-gray-100 rounded-2xl flex items-center gap-4 hover:border-green-500 hover:bg-green-50 transition-all text-left group"
              >
                <div className="bg-green-100 p-3 rounded-xl group-hover:bg-green-600 group-hover:text-white transition-colors">
                  <ShoppingBag className="w-8 h-8 text-green-600 group-hover:text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-gray-900">I am a Buyer</h3>
                  <p className="text-sm text-gray-500">I want to buy produce in bulk from farmers.</p>
                </div>
              </button>
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
            <button onClick={() => setStep(1)} className="text-green-600 font-bold mb-6 flex items-center gap-1">
              Back
            </button>
            <h2 className="text-3xl font-bold text-gray-900 mb-2">Basic Info</h2>
            <p className="text-gray-500 mb-8 text-lg">Tell us a bit more about yourself.</p>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Full Name</label>
                <input 
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-gray-50 border-none rounded-xl p-4 focus:ring-2 focus:ring-green-500 font-medium"
                  placeholder="Enter your full name"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Phone Number</label>
                <input 
                  type="tel" 
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-gray-50 border-none rounded-xl p-4 focus:ring-2 focus:ring-green-500 font-medium"
                  placeholder="+880 1XXX XXXXXX"
                />
              </div>

              <button 
                onClick={handleSubmit}
                disabled={submitting || !name || !phone}
                className="w-full bg-green-600 text-white py-4 rounded-xl font-bold text-lg shadow-lg shadow-green-100 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 className="w-6 h-6 animate-spin" /> : "Complete Profile"}
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

function Home({ setView }: { setView: (v: any) => void }) {
  const { profile } = useAuth();
  const [showNIDModal, setShowNIDModal] = useState(false);
  const [showSellModal, setShowSellModal] = useState(false);
  
  return (
    <motion.div 
      initial={{ opacity: 0 }} 
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="p-6 space-y-8"
    >
      <section>
        <h2 className="text-sm font-bold text-gray-400 uppercase tracking-[0.2em] mb-2">Welcome Back</h2>
        <h3 className="text-3xl font-black text-gray-900">{profile?.full_name.split(' ')[0]}!</h3>
      </section>

      {profile?.verified_status === 'pending' && (
        <div className="bg-amber-50 border border-amber-100 p-4 rounded-2xl flex gap-4 items-start">
          <div className="bg-amber-100 p-2 rounded-xl">
            <AlertCircle className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <h4 className="font-bold text-amber-900">Verification Required</h4>
            <p className="text-sm text-amber-800/70 mb-3">Please upload your NID to start selling or buying on KrishiBazar.</p>
            <button 
              onClick={() => setShowNIDModal(true)}
              className="bg-amber-600 text-white px-4 py-2 rounded-lg text-sm font-bold"
            >
              Verify Now
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <QuickAction 
          icon={Store} 
          label="Marketplace" 
          color="bg-blue-500" 
          onClick={() => setView('marketplace')} 
        />
        <QuickAction 
          icon={ShoppingBag} 
          label="My Orders" 
          color="bg-purple-500" 
          onClick={() => setView('dashboard')} 
        />
        {profile?.role === 'farmer' && (
          <QuickAction 
            icon={PlusCircle} 
            label="Post Listing" 
            color="bg-green-500" 
            onClick={() => setShowSellModal(true)} 
          />
        )}
        <QuickAction 
          icon={MessageSquare} 
          label="Messages" 
          color="bg-orange-500" 
          onClick={() => {}} 
        />
      </div>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900">Recent Activity</h2>
          <button className="text-green-600 text-sm font-bold">View All</button>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center">
          <p className="text-gray-400">No recent activity to show.</p>
        </div>
      </section>

      {showNIDModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl p-6 relative">
            <button onClick={() => setShowNIDModal(false)} className="absolute top-4 right-4 p-2 bg-gray-100 rounded-full">
              <X className="w-5 h-5" />
            </button>
            <NIDVerification />
          </div>
        </div>
      )}

      {showSellModal && (
        <ProductListing onClose={() => setShowSellModal(false)} />
      )}
    </motion.div>
  );
}

function QuickAction({ icon: Icon, label, color, onClick }: { icon: any, label: string, color: string, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className="bg-white p-6 rounded-3xl border border-gray-100 flex flex-col gap-4 text-left hover:shadow-xl hover:shadow-gray-100 transition-all"
    >
      <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg", color)}>
        <Icon className="w-6 h-6" />
      </div>
      <span className="font-bold text-gray-900">{label}</span>
    </button>
  );
}

function Marketplace() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const { user, profile } = useAuth();

  useEffect(() => {
    const q = query(
      collection(db, 'products'),
      where('status', '==', 'active'),
      orderBy('created_at', 'desc'),
      limit(20)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const p = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      setProducts(p);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'products');
    });

    return () => unsubscribe();
  }, []);

  const handleOrder = async (product: Product) => {
    if (!user || !profile) return;
    if (profile.verified_status !== 'verified') {
      toast.error("You must be verified to place an order.");
      return;
    }

    try {
      await addDoc(collection(db, 'orders'), {
        buyer_id: user.uid,
        farmer_id: product.farmer_id,
        product_id: product.id,
        quantity_ordered: 1, // Default to 1 for now
        agreed_price: product.price_per_unit,
        status: 'pending',
        created_at: Timestamp.now()
      });
      toast.success("Order request sent to farmer!");
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'orders');
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }} 
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="p-6"
    >
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Marketplace</h2>
        <div className="flex gap-2">
          {/* Filters could go here */}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-green-600" />
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <Store className="w-12 h-12 text-gray-200 mx-auto mb-4" />
          <p className="text-gray-400">No products available at the moment.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {products.map(product => (
            <div key={product.id} className="bg-white p-4 rounded-2xl border border-gray-100 flex gap-4">
              <div className="w-24 h-24 bg-gray-100 rounded-xl flex-shrink-0 overflow-hidden">
                {product.image_urls && product.image_urls[0] ? (
                  <img src={product.image_urls[0]} className="w-full h-full object-cover" alt={product.product_name} referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-300">
                    <ShoppingBag className="w-8 h-8" />
                  </div>
                )}
              </div>
              <div className="flex-1">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-lg">{product.product_name}</h3>
                    <p className="text-xs text-gray-400 uppercase font-bold tracking-wider">{product.category}</p>
                  </div>
                  <span className="text-green-600 font-bold">৳{product.price_per_unit}/{product.unit}</span>
                </div>
                <p className="text-sm text-gray-500 mb-2">{product.district}, {product.upazila}</p>
                <div className="flex items-center justify-between mt-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-green-600" />
                    <span className="text-xs font-medium text-gray-600">Verified Farmer</span>
                  </div>
                  <button 
                    onClick={() => handleOrder(product)}
                    className="bg-green-600 text-white px-4 py-1.5 rounded-lg text-xs font-bold shadow-sm"
                  >
                    Order Now
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

function Dashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const { user, profile } = useAuth();

  useEffect(() => {
    if (!user) return;
    
    const field = profile?.role === 'farmer' ? 'farmer_id' : 'buyer_id';
    const q = query(
      collection(db, 'orders'),
      where(field, '==', user.uid),
      orderBy('created_at', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const o = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
      setOrders(o);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    });

    return () => unsubscribe();
  }, [user, profile]);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }} 
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="p-6"
    >
      <h2 className="text-2xl font-bold mb-6">My Orders</h2>
      
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-green-600" />
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <ShoppingBag className="w-12 h-12 text-gray-200 mx-auto mb-4" />
          <p className="text-gray-400">You haven't placed or received any orders yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map(order => (
            <div key={order.id} className="bg-white p-4 rounded-2xl border border-gray-100">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Order #{order.id.slice(0, 8)}</span>
                <span className={cn(
                  "text-[10px] font-black uppercase px-2 py-1 rounded-md",
                  order.status === 'pending' ? "bg-amber-100 text-amber-600" :
                  order.status === 'accepted' ? "bg-blue-100 text-blue-600" :
                  order.status === 'completed' ? "bg-green-100 text-green-600" :
                  "bg-red-100 text-red-600"
                )}>
                  {order.status}
                </span>
              </div>
              <div className="flex justify-between items-end">
                <div>
                  <p className="text-sm text-gray-500">Placed on {format(order.created_at.toDate(), 'MMM dd, yyyy')}</p>
                  <p className="font-bold text-lg">৳{order.agreed_price}</p>
                </div>
                {profile?.role === 'farmer' && order.status === 'pending' && (
                  <div className="flex gap-2">
                    <button className="bg-green-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold">Accept</button>
                    <button className="bg-red-50 text-red-600 px-3 py-1.5 rounded-lg text-xs font-bold">Reject</button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

function Profile() {
  const { profile, logout } = useAuth();
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }} 
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="p-6"
    >
      <div className="flex flex-col items-center text-center mb-8">
        <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mb-4">
          <UserIcon className="w-12 h-12 text-green-600" />
        </div>
        <h2 className="text-2xl font-bold">{profile?.full_name}</h2>
        <p className="text-gray-500 uppercase tracking-widest text-xs font-bold mt-1">{profile?.role}</p>
      </div>

      <div className="space-y-4">
        <div className="bg-white p-4 rounded-2xl border border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-green-600" />
            <span className="font-medium">Verification Status</span>
          </div>
          <span className="text-amber-600 font-bold text-sm uppercase">{profile?.verified_status}</span>
        </div>
        
        <button 
          onClick={logout}
          className="w-full bg-red-50 text-red-600 py-4 rounded-2xl font-bold flex items-center justify-center gap-2"
        >
          <LogOut className="w-5 h-5" />
          Sign Out
        </button>
      </div>
    </motion.div>
  );
}

function AdminPanel() {
  const [verifications, setVerifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'nid_verifications'),
      where('status', '==', 'pending'),
      orderBy('created_at', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const v = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setVerifications(v);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'nid_verifications');
    });

    return () => unsubscribe();
  }, []);

  const handleVerify = async (v: any, status: 'verified' | 'rejected') => {
    try {
      // Update verification doc
      await setDoc(doc(db, 'nid_verifications', v.id), {
        ...v,
        status,
        reviewed_at: Timestamp.now()
      });

      // Update user profile
      await setDoc(doc(db, 'users', v.user_id), {
        verified_status: status
      }, { merge: true });

      toast.success(`User ${status} successfully!`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'nid_verifications');
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }} 
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="p-6"
    >
      <h2 className="text-2xl font-bold mb-6">Admin Panel</h2>
      
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-green-600" />
        </div>
      ) : verifications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <ShieldCheck className="w-12 h-12 text-gray-200 mx-auto mb-4" />
          <p className="text-gray-400">No pending NID verifications.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {verifications.map(v => (
            <div key={v.id} className="bg-white p-6 rounded-3xl border border-gray-100 space-y-4">
              <div className="flex justify-between items-center">
                <span className="font-bold text-gray-900">User ID: {v.user_id.slice(0, 8)}</span>
                <span className="text-xs text-gray-400">{format(v.created_at.toDate(), 'MMM dd, HH:mm')}</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="aspect-video bg-gray-100 rounded-xl overflow-hidden">
                  <img src={v.nid_front_url} className="w-full h-full object-cover" alt="NID Front" referrerPolicy="no-referrer" />
                </div>
                <div className="aspect-video bg-gray-100 rounded-xl overflow-hidden">
                  <img src={v.nid_back_url} className="w-full h-full object-cover" alt="NID Back" referrerPolicy="no-referrer" />
                </div>
              </div>
              <div className="flex gap-4">
                <button 
                  onClick={() => handleVerify(v, 'verified')}
                  className="flex-1 bg-green-600 text-white py-3 rounded-xl font-bold"
                >
                  Approve
                </button>
                <button 
                  onClick={() => handleVerify(v, 'rejected')}
                  className="flex-1 bg-red-50 text-red-600 py-3 rounded-xl font-bold"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
