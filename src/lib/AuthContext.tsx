import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged, signOut as firebaseSignOut } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { doc, getDocFromServer, setDoc } from 'firebase/firestore';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Only test connection once
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'system', 'connection'));
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error('Please check your Firebase configuration.');
        }
      }
    };
    testConnection();

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        // Create user doc if it doesn't exist
        try {
          const userDocRef = doc(db, 'users', currentUser.uid);
          const userDoc = await getDocFromServer(userDocRef);
          
          if (!userDoc.exists()) {
             await setDoc(userDocRef, {
               email: currentUser.email,
               name: currentUser.displayName || currentUser.email?.split('@')[0] || 'Player',
               createdAt: Date.now(),
               updatedAt: Date.now()
             });
          }
        } catch (error) {
           console.error("Error creating user doc:", error);
           // Handle errors if needed but continue authenticating
        }
      }
      setUser(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signOut = async () => {
    try {
      await firebaseSignOut(auth);
    } catch (error) {
      console.error('Error signing out', error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
