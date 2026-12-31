import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { User, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { doc, getDocFromServer } from 'firebase/firestore';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  error: string | null;
  signIn: () => Promise<void>;
  signingIn: boolean;
  logOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  error: null,
  signIn: async () => {},
  signingIn: false,
  logOut: async () => {},
  clearError: () => {}
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const signInLock = useRef(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(null);
      if (!u) { setLoading(false); return; }
      setLoading(true);
      try {
        // Read only: never create profiles in the actual ERP during validation.
        const profile = await getDocFromServer(doc(db, 'users', u.uid));
        if (auth.currentUser?.uid !== u.uid) return;
        if (!profile.exists()) {
          setError('Esta prévia é exclusiva das contas já cadastradas no ERP.');
          await signOut(auth);
          return;
        }
        setUser(u);
      } catch {
        setError('Não foi possível verificar o cadastro existente.');
        await signOut(auth);
      } finally { setLoading(false); }
    }, () => { setLoading(false); setError('Não foi possível restaurar a sessão. Tente entrar novamente.'); });
    return unsub;
  }, []);

  const signIn = async () => {
    if (signInLock.current) return;
    signInLock.current = true;
    setSigningIn(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (e: any) {
      console.error(e);
      let message = "Ocorreu um erro ao fazer login. Tente novamente.";
      if (e.code === 'auth/popup-blocked') {
        message = "O popup de login foi bloqueado pelo navegador. Por favor, permita popups para este site ou abra o aplicativo em uma nova aba.";
      } else if (e.code === 'auth/cancelled-popup-request' || e.code === 'auth/popup-closed-by-user') {
        message = "O login foi cancelado, a janela foi fechada ou bloqueada por políticas de privacidade do navegador (comum em iframes). Por favor, abra o aplicativo em uma nova aba para fazer o login de forma direta.";
      } else if (e.code === 'auth/unauthorized-domain') {
        message = "Este domínio (" + window.location.hostname + ") não está autorizado no Firebase. Adicione este domínio no painel do Firebase Console (Authentication > Settings > Authorized Domains).";
      } else if (e.message && (e.message.includes('network-error') || e.code === 'auth/network-request-failed')) {
        message = "Erro de conexão com o Firebase. Verifique sua conexão de rede ou se o seu firewall/rede corporativa está bloqueando os servidores do Google. Tente usar dados móveis (4G/5G) se persistir.";
      }
      const code = typeof e?.code === 'string' && /^auth\/[a-z-]+$/.test(e.code) ? e.code : 'auth/session-error';
      setError(message + ' (' + code + ')');
    } finally {
      signInLock.current = false;
      setSigningIn(false);
    }
  };

  const logOut = async () => {
    await signOut(auth);
  };

  const clearError = () => setError(null);

  return (
    <AuthContext.Provider value={{ user, loading, error, signIn, signingIn, logOut, clearError }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
