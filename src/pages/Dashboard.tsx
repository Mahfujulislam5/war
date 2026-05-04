import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Play, Trophy, Activity, Users, Settings } from 'lucide-react';
import { collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { getFlagUrl } from '../lib/countryData';

const BattleModes = [
  { id: 'fast_chaos', name: 'Fast Chaos', desc: 'High speed bounce & rotate', color: 'bg-red-600' },
  { id: 'gap_exit', name: 'Gap Exit', desc: 'Escape the opening limit', color: 'bg-orange-600' },
  { id: 'jump_chaos', name: 'Jump Chaos', desc: 'Vertical impulses & gravity', color: 'bg-purple-600' },
  { id: 'spin_scatter', name: 'Spin & Scatter', desc: 'Rotate then explode randomly', color: 'bg-blue-600' },
  { id: 'drop_mode', name: 'Gravity Drop', desc: 'Fall from top, survive bottom', color: 'bg-cyan-600' },
  { id: 'mixed_ultra', name: 'Mixed Ultra', desc: 'Absolute chaos combined', color: 'bg-pink-600' },
  { id: 'auto_random', name: 'Auto Random', desc: 'Dynamically shifts modes', color: 'bg-indigo-600' }
];

export default function Dashboard() {
  const navigate = useNavigate();
  const [topCountry, setTopCountry] = useState<any>(null);
  const [totalRounds, setTotalRounds] = useState(0);
  const [selectedMode, setSelectedMode] = useState('circle');
  const [flagCount, setFlagCount] = useState(30);

  useEffect(() => {
    async function loadStats() {
      try {
        const q = query(collection(db, 'rankings'), orderBy('wins', 'desc'), limit(1));
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          setTopCountry(snapshot.docs[0].data());
        }
        setTotalRounds((snapshot.docs[0]?.data()?.wins || 0) * 12 + 45); 
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'rankings');
      }
    }
    loadStats();
  }, []);

  return (
    <div className="animate-in fade-in duration-500 pb-10">
      <header className="mb-10">
        <h1 className="text-3xl md:text-5xl font-display font-bold mb-2 uppercase text-white glow-text-red shadow-red-500">DASHBOARD</h1>
        <p className="text-gray-400">Welcome to the Flag Battle Command Center</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        {/* Start Live Card */}
        <div className="bg-dark-800 border border-dark-700 rounded-2xl p-6 md:col-span-2 relative overflow-hidden group shadow-xl">
          <div className="absolute top-0 right-0 -m-8 w-64 h-64 bg-primary-900/30 rounded-full blur-[60px] pointer-events-none transition-all group-hover:bg-primary-500/30" />
          
          <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
            <Settings className="text-primary-500" /> BATTLE SETTINGS
          </h2>
          
          <div className="mb-6 z-10 relative">
            <label className="block text-sm font-medium text-gray-400 mb-2 font-mono">Select Mode</label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {BattleModes.map(mode => (
                <button
                  key={mode.id}
                  onClick={() => setSelectedMode(mode.id)}
                  className={`p-3 rounded-xl border flex flex-col items-center justify-center text-center transition-all ${
                    selectedMode === mode.id 
                      ? `border-${mode.color.split('-')[1]}-500 bg-dark-700 shadow-[0_0_15px_rgba(255,255,255,0.1)]` 
                      : 'border-dark-600 bg-dark-900/50 hover:bg-dark-700/50 text-gray-400'
                  }`}
                >
                  <span className={`font-bold font-display ${selectedMode === mode.id ? 'text-white' : ''}`}>{mode.name}</span>
                  <span className="text-[10px] mt-1 opacity-80">{mode.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mb-8 z-10 relative">
            <label className="block text-sm font-medium text-gray-400 mb-2 font-mono">
              Country Count: <span className="text-white font-bold">{flagCount}</span>
            </label>
            <input 
              type="range" 
              min="20" 
              max="100" 
              value={flagCount} 
              onChange={(e) => setFlagCount(parseInt(e.target.value))}
              className="w-full accent-primary-500 h-2 bg-dark-900 rounded-lg appearance-none cursor-pointer"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1 font-mono">
              <span>20</span>
              <span>100</span>
            </div>
          </div>
          
          <button 
            onClick={() => navigate(`/live?mode=${selectedMode}&count=${flagCount}`)}
            className="bg-primary-600 hover:bg-primary-500 text-white font-display text-xl font-bold py-5 px-8 rounded-xl transition-all glow-red flex items-center gap-3 w-full justify-center z-10 relative border border-primary-400"
          >
            <Play className="fill-white w-6 h-6" />
            START LIVE SIMULATION
          </button>
        </div>

        {/* Stats Card */}
        <div className="bg-dark-800 border border-dark-700 rounded-2xl p-6 flex flex-col justify-center divide-y divide-dark-700 shadow-xl">
          <div className="flex items-center gap-4 pb-6">
            <div className="w-12 h-12 rounded-full bg-dark-900 border border-dark-600 flex items-center justify-center text-primary-500">
              <Activity />
            </div>
            <div>
              <p className="text-gray-400 text-sm font-mono">Total Rounds</p>
              <p className="text-3xl font-display font-bold">{totalRounds.toLocaleString()}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4 pt-6">
            <div className="w-12 h-12 rounded-full bg-dark-900 border border-dark-600 flex items-center justify-center text-yellow-500">
              <Users />
            </div>
            <div>
              <p className="text-gray-400 text-sm font-mono">Active Viewers</p>
              <p className="text-3xl font-display font-bold">1,024</p>
            </div>
          </div>
        </div>
      </div>

      <h2 className="text-xl font-bold mb-4 uppercase tracking-wider text-gray-300 font-display flex items-center gap-2">
        <Trophy className="text-yellow-500" /> Reigning Champion
      </h2>
      
      {topCountry ? (
        <div className="bg-gradient-to-br from-dark-800 to-dark-900 border border-dark-700 rounded-2xl p-6 flex items-center gap-6 shadow-2xl relative overflow-hidden">
          <div className="absolute inset-0 bg-yellow-500/5 pointer-events-none"></div>
          <div className="w-32 h-20 overflow-hidden rounded-lg shadow-[0_0_20px_rgba(250,204,21,0.2)] border-2 border-dark-600 relative z-10">
            <img 
              src={getFlagUrl(topCountry.code)} 
              alt={topCountry.country} 
              className="w-full h-full object-cover"
            />
          </div>
          <div className="z-10">
            <h3 className="text-3xl font-display font-bold text-white mb-1 uppercase drop-shadow-md">{topCountry.country}</h3>
            <p className="text-yellow-500 font-display font-bold flex items-center gap-2 text-lg">
              <Trophy size={20} className="fill-yellow-500" /> {topCountry.wins} WINS
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-dark-800 border border-dark-700 rounded-2xl p-8 text-center text-gray-500 shadow-xl">
          No matches played yet. Start a simulation to begin recording victories!
        </div>
      )}
    </div>
  );
}
