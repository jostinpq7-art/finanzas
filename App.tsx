import React, { useState, useEffect } from 'react';
import { auth, googleProvider, isMock } from './firebase';
import { signInWithPopup, onAuthStateChanged, User, signOut, createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithRedirect, getRedirectResult } from 'firebase/auth';
import { addTransaction, getUserTransactions, updateTransactionStatus } from './services/transactionService';
import { Transaction, TransactionStatus } from './types';
import Dashboard from './components/Dashboard';
import TransactionForm from './components/TransactionForm';
import { GLASS_BUTTON_PRIMARY, GLASS_CLASSES, GLASS_INPUT } from './constants';
import { LayoutDashboard, Plus, LogOut, Hexagon, AlertTriangle } from 'lucide-react';

const Alert: React.FC<{ message: string; onClose: () => void }> = ({ message, onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-fade-in">
    <div className={`${GLASS_CLASSES} p-8 max-w-sm w-full text-center bg-white shadow-2xl`}>
      <div className="mx-auto w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mb-4">
        <Plus className="w-6 h-6 text-emerald-600" />
      </div>
      <h3 className="text-xl font-bold text-slate-900 mb-2">¡Guardado!</h3>
      <p className="text-slate-500 mb-6">{message}</p>
      <button onClick={onClose} className={GLASS_BUTTON_PRIMARY}>Aceptar</button>
    </div>
  </div>
);

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<'dashboard' | 'form'>('dashboard');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [authMethod, setAuthMethod] = useState<'google' | 'email'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isMock) {
      const storedUser = localStorage.getItem('demo_glass_user');
      if (storedUser) {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
        loadData(parsedUser.uid);
      }
      setLoading(false);
    } else if (auth) {
      // handle redirect result (useful if using redirect sign-in on mobile)
      (async () => {
        try {
          const res = await getRedirectResult(auth);
          if (res && res.user) {
            console.log('Redirect sign-in result', res.user);
          }
        } catch (e) {
          console.warn('getRedirectResult', e);
        }
      })();

      const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
        setUser(currentUser);
        if (currentUser) {
          await loadData(currentUser.uid);
        }
        setLoading(false);
      });
      return () => unsubscribe();
    } else {
      setLoading(false);
    }
  }, []);

  const loadData = async (uid: string) => {
    const data = await getUserTransactions(uid);
    setTransactions(data);
  };

  const handleLogin = async () => {
    setError(null);
    if (authMethod === 'email') {
      return handleEmailSignIn();
    }

    if (isMock) {
      const mockUser: any = {
        uid: "demo_user_123",
        displayName: "Usuario Demo",
        email: "demo@glass.app",
        photoURL: "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix"
      };
      localStorage.setItem('demo_glass_user', JSON.stringify(mockUser));
      setUser(mockUser);
      await loadData(mockUser.uid);
      return;
    }

    try {
      if (auth && googleProvider) {
        // prefer redirect on mobile
        const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || navigator.vendor || (window as any).opera) : '';
        const isMobileUA = /android|iphone|ipad|ipod|mobile/i.test(ua);
        if (isMobileUA) {
          await signInWithRedirect(auth, googleProvider);
        } else {
          try {
            await signInWithPopup(auth, googleProvider);
          } catch (err) {
            console.warn('Popup blocked, falling back to redirect', err);
            await signInWithRedirect(auth, googleProvider);
          }
        }
      }
    } catch (error) {
      console.error("Login failed", error);
      setError('Error de configuración de Firebase. Revise la consola.');
    }
  };

  const handleEmailSignIn = async () => {
    setError(null);
    if (!email || !password) {
      setError('Ingresa correo y contraseña.');
      return;
    }

    if (isMock) {
      const mockUser: any = { uid: `demo_${email}`, displayName: email.split('@')[0], email };
      localStorage.setItem('demo_glass_user', JSON.stringify(mockUser));
      setUser(mockUser);
      await loadData(mockUser.uid);
      return;
    }

    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (e) {
      console.error('Email sign-in failed', e);
      setError('Error de inicio de sesión. Revisa tus credenciales.');
    }
  };

  const handleEmailSignUp = async () => {
    setError(null);
    if (!email || !password) {
      setError('Ingresa correo y contraseña.');
      return;
    }

    if (isMock) {
      const mockUser: any = { uid: `demo_${email}`, displayName: email.split('@')[0], email };
      localStorage.setItem('demo_glass_user', JSON.stringify(mockUser));
      setUser(mockUser);
      await loadData(mockUser.uid);
      return;
    }

    try {
      await createUserWithEmailAndPassword(auth, email, password);
    } catch (e) {
      console.error('Email sign-up failed', e);
      setError('No se pudo crear la cuenta. Revisa la consola.');
    }
  };

  const handleLogout = () => {
    if (isMock) {
      localStorage.removeItem('demo_glass_user');
      setUser(null);
      setTransactions([]);
      return;
    }

    if (auth) {
      signOut(auth);
      setTransactions([]);
    }
  };

  const handleSaveTransaction = async (data: any) => {
    if (!user) return;
    try {
      await addTransaction(data);
      setAlertMessage("La transacción ha sido registrada exitosamente.");
      await loadData(user.uid);
    } catch (error) {
      console.error(error);
    }
  };

  const handleSettleDebt = async (id: string) => {
      if(!user) return;
      try {
          await updateTransactionStatus(id, TransactionStatus.PAID);
          await loadData(user.uid);
      } catch (e) {
          console.error(e);
      }
  };

  const handleDeleteTransaction = (id: string) => {
      const newTransactions = transactions.filter(t => t.id !== id);
      setTransactions(newTransactions);
      if(isMock) {
        localStorage.setItem('demo_glass_transactions', JSON.stringify(newTransactions));
      }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-slate-900 bg-[#F8F9FA]">Cargando...</div>;
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-[#F8F9FA]">
        <div className={`max-w-md w-full p-10 ${GLASS_CLASSES} text-center shadow-xl`}>
          <div className="mx-auto w-16 h-16 bg-slate-900 rounded-2xl flex items-center justify-center mb-6 shadow-lg shadow-slate-900/20">
            <Hexagon className="w-8 h-8 text-white" strokeWidth={2} />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Finanzas Glass</h1>
          <p className="text-slate-500 mb-8 font-medium">Gestión inteligente para tu Club y Hogar.</p>
          
          {isMock && (
            <div className="mb-6 p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-700 text-sm flex items-center justify-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4" />
              <span>Modo Demo (Sin Backend)</span>
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-center gap-2 justify-center">
              <button onClick={() => setAuthMethod('google')} className={`px-4 py-2 rounded-lg ${authMethod === 'google' ? 'bg-slate-900 text-white' : 'bg-white text-slate-500 border border-slate-200'}`}>Google</button>
              <button onClick={() => setAuthMethod('email')} className={`px-4 py-2 rounded-lg ${authMethod === 'email' ? 'bg-slate-900 text-white' : 'bg-white text-slate-500 border border-slate-200'}`}>Correo</button>
            </div>

            {authMethod === 'google' ? (
              <button onClick={handleLogin} className={GLASS_BUTTON_PRIMARY}>
                {isMock ? 'Ingresar (Modo Prueba)' : 'Iniciar Sesión con Google'}
              </button>
            ) : (
              <div className="space-y-3">
                <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Correo electrónico" className={`${GLASS_INPUT || 'border border-slate-200 rounded-lg px-4 py-2'} w-full`} />
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Contraseña" className={`${GLASS_INPUT || 'border border-slate-200 rounded-lg px-4 py-2'} w-full`} />
                <div className="flex gap-2">
                  <button onClick={handleEmailSignIn} className={`${GLASS_BUTTON_PRIMARY} flex-1`}>Ingresar</button>
                  <button onClick={handleEmailSignUp} className={`flex-1 px-4 py-2 rounded-lg bg-slate-100 text-slate-700`}>Crear cuenta</button>
                </div>
                {error && <p className="text-rose-600 text-sm">{error}</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24 md:pb-6 relative bg-[#F8F9FA]">
      {/* Alert Modal */}
      {alertMessage && <Alert message={alertMessage} onClose={() => setAlertMessage(null)} />}

      {/* Header */}
      <header className="px-6 py-4 flex justify-between items-center sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-slate-100 shadow-sm">
             {user.photoURL && <img src={user.photoURL} alt="Profile" className="w-full h-full object-cover" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-slate-900 font-bold text-sm leading-tight">Hola, {user.displayName?.split(' ')[0]}</h1>
              {isMock && <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full border border-amber-200 font-bold tracking-wide">DEMO</span>}
            </div>
            <p className="text-slate-500 text-xs font-medium">Bienvenido de nuevo</p>
          </div>
        </div>
        <button onClick={handleLogout} className="p-2 text-slate-400 hover:text-rose-600 transition-colors bg-slate-50 rounded-xl">
          <LogOut className="w-5 h-5" strokeWidth={1.5} />
        </button>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto p-4 md:p-8">
        {view === 'dashboard' ? (
          <div className="animate-fade-in">
            <Dashboard transactions={transactions} onSettleDebt={handleSettleDebt} />
          </div>
        ) : (
          <div className="animate-fade-in">
            <TransactionForm 
                onSave={handleSaveTransaction} 
                userId={user.uid} 
                recentTransactions={transactions}
                onDelete={handleDeleteTransaction}
                onSettleDebt={handleSettleDebt}
            />
          </div>
        )}
      </main>

      {/* Floating Action Bar (Mobile Navigation) */}
      <nav className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-40">
        <div className={`flex items-center gap-3 p-2 bg-white border border-slate-200 shadow-xl shadow-slate-200/50 rounded-2xl`}>
          <button 
            onClick={() => setView('dashboard')}
            className={`p-4 rounded-xl transition-all ${view === 'dashboard' ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}
          >
            <LayoutDashboard className="w-6 h-6" strokeWidth={2} />
          </button>
          <button 
            onClick={() => setView('form')}
            className={`p-4 rounded-xl transition-all ${view === 'form' ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}
          >
            <Plus className="w-6 h-6" strokeWidth={2} />
          </button>
        </div>
      </nav>
    </div>
  );
};

export default App;