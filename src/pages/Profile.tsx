import React, { useEffect, useState } from 'react';
import { useAuth } from '../lib/AuthContext';
import { LogOut, User as UserIcon } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export default function Profile() {
  const { user, signOut } = useAuth();
  const [profileData, setProfileData] = useState<{name: string, email: string} | null>(null);

  useEffect(() => {
    if (user?.uid) {
      async function loadProfile() {
        try {
          const docRef = doc(db, 'users', user!.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setProfileData(docSnap.data() as any);
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${user!.uid}`);
        }
      }
      loadProfile();
    }
  }, [user]);

  return (
    <div className="animate-in fade-in duration-500 max-w-2xl mx-auto">
      <header className="mb-10 text-center">
        <div className="w-24 h-24 rounded-full bg-dark-800 border border-dark-700 flex items-center justify-center mx-auto mb-4 relative">
          <UserIcon size={40} className="text-gray-400" />
          <div className="absolute inset-0 rounded-full border-2 border-primary-500 glow-red opacity-50 pointer-events-none"></div>
        </div>
        <h1 className="text-3xl font-display font-bold text-white">COMMANDER PROFILE</h1>
      </header>

      <div className="bg-dark-800 border border-dark-700 rounded-2xl p-6 sm:p-10 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-primary-900 rounded-full blur-[50px] opacity-20 pointer-events-none"></div>

        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-500 uppercase tracking-wider mb-2 font-mono">Display Name</label>
            <div className="text-xl font-bold p-3 bg-dark-900 border border-dark-700 rounded-lg">
              {profileData?.name || user?.displayName || 'Unknown Commander'}
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-500 uppercase tracking-wider mb-2 font-mono">Email Address</label>
            <div className="text-lg p-3 bg-dark-900 border border-dark-700 rounded-lg text-gray-300">
              {profileData?.email || user?.email || 'No email provided'}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-500 uppercase tracking-wider mb-2 font-mono">Status</label>
            <div className="flex items-center gap-2 text-green-500 font-bold">
              <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse"></div>
              ONLINE & READY
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-dark-700">
          <button 
            onClick={signOut}
            className="w-full flex items-center justify-center gap-2 p-4 bg-dark-900 hover:bg-dark-700 text-red-500 font-bold rounded-xl transition-colors border border-red-500/20 hover:border-red-500 border-dashed"
          >
            <LogOut size={20} />
            TERMINATE SESSION (LOGOUT)
          </button>
        </div>
      </div>
    </div>
  );
}
