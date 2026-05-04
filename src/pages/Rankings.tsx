import React, { useEffect, useState } from 'react';
import { collection, query, orderBy, getDocs } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Trophy, Loader2 } from 'lucide-react';
import { getFlagUrl } from '../lib/countryData';

interface RankingData {
  country: string;
  code: string;
  wins: number;
  score: number;
}

export default function Rankings() {
  const [rankings, setRankings] = useState<RankingData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadRankings() {
      try {
        const q = query(collection(db, 'rankings'), orderBy('wins', 'desc'));
        const snapshot = await getDocs(q);
        setRankings(snapshot.docs.map(doc => doc.data() as RankingData));
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'rankings');
      } finally {
        setLoading(false);
      }
    }
    loadRankings();
  }, []);

  return (
    <div className="animate-in fade-in duration-500">
      <header className="mb-10 flex items-center gap-4">
        <Trophy className="text-primary-500 w-10 h-10" />
        <div>
          <h1 className="text-3xl md:text-5xl font-display font-bold mb-1">GLOBAL RANKINGS</h1>
          <p className="text-gray-400">Top executing countries worldwide</p>
        </div>
      </header>

      {loading ? (
        <div className="flex justify-center p-20">
          <Loader2 className="animate-spin text-primary-500 w-12 h-12" />
        </div>
      ) : rankings.length === 0 ? (
        <div className="bg-dark-800 border border-dark-700 rounded-2xl p-10 text-center text-gray-500">
          <p className="text-lg">No battle data available yet.</p>
          <p className="text-sm mt-2">Start a live battle to populate the leaderboard.</p>
        </div>
      ) : (
        <div className="bg-dark-800 border border-dark-700 rounded-2xl overflow-hidden shadow-2xl">
          <div className="grid grid-cols-[auto_1fr_auto_auto] gap-4 p-4 border-b border-dark-700 bg-dark-900/50 text-xs text-gray-400 font-bold tracking-wider uppercase font-mono">
            <div className="w-10 text-center">#</div>
            <div>Country</div>
            <div className="w-20 text-center">Score</div>
            <div className="w-20 text-center">Wins</div>
          </div>
          
          <div className="divide-y divide-dark-700">
            {rankings.map((rank, idx) => (
              <div 
                key={rank.code}
                className="grid grid-cols-[auto_1fr_auto_auto] gap-4 p-4 items-center hover:bg-dark-700/50 transition-colors"
              >
                <div className={`w-10 text-center font-display font-bold text-xl ${idx === 0 ? 'text-yellow-400' : idx === 1 ? 'text-gray-300' : idx === 2 ? 'text-amber-600' : 'text-gray-600'}`}>
                  {idx + 1}
                </div>
                
                <div className="flex items-center gap-4">
                  <div className="w-10 h-6 overflow-hidden rounded shadow border border-dark-600 relative">
                    <img src={getFlagUrl(rank.code)} alt={rank.code} className="w-full h-full object-cover" />
                  </div>
                  <span className="font-bold text-white sm:text-lg">{rank.country}</span>
                  {idx === 0 && <Trophy size={16} className="text-yellow-400 ml-2" />}
                </div>
                
                <div className="w-20 text-center font-mono text-gray-300">
                  {rank.score.toLocaleString()}
                </div>
                
                <div className="w-20 text-center font-display font-bold text-primary-500">
                  {rank.wins}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
