import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { X, Trophy, Volume2, Settings, User } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { doc, getDoc, setDoc, updateDoc, increment, collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { countries, getFlagUrl } from '../lib/countryData';
import { generateLiveMessage } from '../lib/simulationData';
import { audioManager } from '../lib/audioManager';
import { CustomPhysicsEngine, PhysicsBody } from '../lib/PhysicsEngine';
import { cn } from '../lib/utils';

export default function LiveBattle() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const mode = searchParams.get('mode') || 'fast_chaos';
  const flagCount = parseInt(searchParams.get('count') || '30', 10);

  const [round, setRound] = useState(1);
  const [winner, setWinner] = useState<PhysicsBody | null>(null);
  const [activeCount, setActiveCount] = useState(0);
  const [eliminatedQueue, setEliminatedQueue] = useState<PhysicsBody[]>([]);
  const [champions, setChampions] = useState<any[]>([]);
  const [explosions, setExplosions] = useState<{id: string, x: number, y: number}[]>([]);
  
  const [chatMessages, setChatMessages] = useState<{id: number, user: string, text: string, isSystem?: boolean}[]>([]);

  const [lastWinnerCache, setLastWinnerCache] = useState<any>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [theme, setTheme] = useState('dark');

  const themeConfig: Record<string, { bg: string, accent: string }> = {
    dark: { bg: 'bg-[#0a0a0a]', accent: 'bg-red-600' },
    ocean: { bg: 'bg-[#02111c]', accent: 'bg-blue-600' },
    synth: { bg: 'bg-[#1b0826]', accent: 'bg-fuchsia-600' },
  };

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    audioManager.setMuted(next);
  };

  const engineRef = useRef(new CustomPhysicsEngine());
  const requestRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const bgRingRef = useRef<HTMLDivElement>(null);
  const turbine1Ref = useRef<HTMLDivElement>(null);
  const turbine2Ref = useRef<HTMLDivElement>(null);
  const modeDisplayRef = useRef<HTMLDivElement>(null);

  // Initialize & fetch last winner
  useEffect(() => {
    const handleFirstClick = () => {
      audioManager.init();
      audioManager.playHypeLoop();
      document.removeEventListener('click', handleFirstClick);
    };
    document.addEventListener('click', handleFirstClick);
    fetchLastWinner();

    return () => {
      audioManager.stopHypeLoop();
      document.removeEventListener('click', handleFirstClick);
      cancelAnimationFrame(requestRef.current);
    };
  }, []);

  const fetchLastWinner = async () => {
    try {
      const q = query(collection(db, 'rankings'), orderBy('wins', 'desc'), limit(4));
      const snap = await getDocs(q);
      if (!snap.empty) {
         const topDocs = snap.docs.map(doc => doc.data());
         setLastWinnerCache(topDocs[0]);
         setChampions(topDocs.slice(0, 4));
      }
    } catch(e) {}
  };

  // Start Round Lifecycle
  useEffect(() => {
    setWinner(null);
    setEliminatedQueue([]);
    setExplosions([]);
    
    // Init physics
    engineRef.current.init(
      mode, 
      flagCount, 
      (body) => {
        audioManager.playElimination();
        setEliminatedQueue(prev => [body, ...prev]);
        setActiveCount(prev => prev - 1);
        
        // Add explosion
        const expId = body.id + Date.now();
        setExplosions(prev => [...prev, { id: expId, x: body.x, y: body.y }]);
        setTimeout(() => {
           setExplosions(prev => prev.filter(e => e.id !== expId));
        }, 500); // 500ms explosion
      }
    );
    
    setActiveCount(engineRef.current.bodies.length);

    const update = () => {
      engineRef.current.update();
      
      if ((engineRef.current.activeModeReal === 'gap_exit' || engineRef.current.activeModeReal === 'mixed_ultra' || engineRef.current.activeModeReal === 'jump_chaos') && bgRingRef.current) {
        // match physics gap rotation speed
        bgRingRef.current.style.transform = `translate(-50%, -50%) rotate(${engineRef.current.rotation * 0.03}rad)`;
      }

      const t1 = turbine1Ref.current;
      const t2 = turbine2Ref.current;
      if (t1 && t2 && (engineRef.current.activeModeReal === 'jump_chaos' || engineRef.current.activeModeReal === 'mixed_ultra')) {
         t1.style.left = `25%`;
         t1.style.top = `50%`;
         t1.style.transform = `translate(-50%, -50%)`;
         
         t2.style.left = `75%`;
         t2.style.top = `50%`;
         t2.style.transform = `translate(-50%, -50%)`;
      }

      if (modeDisplayRef.current) {
        modeDisplayRef.current.innerText = engineRef.current.activeModeReal.replace('_', ' ');
      }

      requestRef.current = requestAnimationFrame(update);
    };
    requestRef.current = requestAnimationFrame(update);

    return () => cancelAnimationFrame(requestRef.current);
  }, [round, mode, flagCount]);

  useEffect(() => {
    if (winner || engineRef.current.activeModeReal === 'gap_exit' || engineRef.current.activeModeReal === 'drop_mode' || engineRef.current.activeModeReal === 'spin_scatter') return; 
    
    const timer = setInterval(() => {
      const alive = engineRef.current.bodies.filter(b => !b.eliminated);
      if (alive.length > 1) {
        const toEliminate = alive[Math.floor(Math.random() * alive.length)];
        toEliminate.eliminated = true;
        engineRef.current.onEliminate(toEliminate);
      }
    }, engineRef.current.activeModeReal === 'fast_chaos' ? 1000 : 1500); // Super fast elimination flow

    return () => clearInterval(timer);
  }, [winner, mode, flagCount]);

  // Check Win Condition
  useEffect(() => {
    const checkWinTimer = setInterval(() => {
      if (winner) return;
      const alive = engineRef.current.bodies.filter(b => !b.eliminated);
      if (alive.length === 1 && engineRef.current.bodies.length > 1) {
        finalizeWin(alive[0]);
      }
    }, 1000);
    return () => clearInterval(checkWinTimer);
  }, [winner]);

  const finalizeWin = async (winBody: PhysicsBody) => {
    setWinner(winBody);
    audioManager.playGoal(); // Victory sound
    
    try {
      const docRef = doc(db, 'rankings', winBody.code);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        await updateDoc(docRef, { wins: increment(1), score: increment(100), updatedAt: Date.now() });
      } else {
        await setDoc(docRef, { country: winBody.name, code: winBody.code, wins: 1, score: 100, updatedAt: Date.now() });
      }
    } catch(e) {}
    
    setTimeout(() => {
      setRound(r => r + 1);
      fetchLastWinner();
    }, 4000);
  };

  // Audience & Chat Generator
  useEffect(() => {
    const chatLoop = setInterval(() => {
      const aliveCountries = engineRef.current.bodies.filter(b => !b.eliminated).map(b => b.name);
      const newMsg = generateLiveMessage(aliveCountries);
      setChatMessages(prev => {
        const arr = [...prev, { id: Date.now(), ...newMsg }];
        if (arr.length > 8) return arr.slice(arr.length - 8);
        return arr;
      });
    }, 2500); // slow chat

    return () => { clearInterval(chatLoop); };
  }, []);

  return (
    <div className={`fixed inset-0 ${themeConfig[theme]?.bg || 'bg-[#0a0a0a]'} overflow-hidden font-sans select-none flex flex-col text-white transition-colors duration-500`}>
      
      {/* BACKGROUND FX */}
      <div className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none opacity-20">
        <div className={`w-[80vw] h-[80vw] md:w-[60vh] md:h-[60vh] ${themeConfig[theme]?.accent || 'bg-red-600'} rounded-full blur-[150px] transition-colors duration-500`}></div>
      </div>

      {/* SETTINGS MODAL */}
      <AnimatePresence>
        {showSettings && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 z-[200] bg-black/80 backdrop-blur-md flex justify-center items-center pointer-events-auto"
          >
             <div className="bg-dark-900 border border-dark-600 p-6 rounded-xl w-80 shadow-2xl relative">
                <button onClick={() => setShowSettings(false)} className="absolute top-4 right-4 text-gray-400 hover:text-white"><X size={20}/></button>
                <div className="flex items-center gap-3 mb-6 border-b border-dark-700 pb-4">
                   <div className="w-12 h-12 bg-dark-700 rounded-full flex items-center justify-center text-gray-400"><User size={24}/></div>
                   <div>
                     <div className="font-bold">Host Profile</div>
                     <div className="text-xs text-green-400">Online</div>
                   </div>
                </div>
                
                <div className="mb-4 text-sm font-bold text-gray-400 uppercase tracking-widest">Theme</div>
                <div className="flex gap-3 mb-6">
                   {Object.keys(themeConfig).map(t => (
                     <button 
                       key={t} onClick={() => setTheme(t)}
                       className={cn("flex-1 py-2 rounded font-bold uppercase text-xs border transition-colors", theme === t ? "bg-white text-black border-white" : "bg-dark-800 text-gray-400 border-dark-600 hover:bg-dark-700")}
                     >
                       {t}
                     </button>
                   ))}
                </div>

                <div className="flex justify-between items-center bg-dark-800 p-3 rounded border border-dark-700">
                   <span className="text-sm font-bold">Sound</span>
                   <button onClick={toggleMute} className={cn("px-4 py-1.5 rounded text-xs font-bold transition-colors", !isMuted ? "bg-red-500 text-white" : "bg-dark-600 text-gray-400")}>
                     {!isMuted ? "ON" : "OFF"}
                   </button>
                </div>
             </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TOP HEADER */}
      <div className="absolute top-0 left-0 right-0 z-50 pointer-events-none p-2 md:p-4 flex flex-col gap-2">
        <div className="flex justify-between items-center w-full">
          <div className="flex items-center gap-3 bg-dark-900/80 backdrop-blur-md rounded-full px-3 py-1.5 border border-dark-600 shadow-xl pointer-events-auto">
            <div className="w-2.5 h-2.5 bg-red-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(255,0,0,0.8)]"></div>
            <span className="font-bold tracking-widest text-xs md:text-sm uppercase">LIVE</span>
            <span className="w-px h-3 bg-dark-600 mx-1"></span>
            <span className="font-mono text-gray-300 text-xs text-center w-6 md:w-8">{activeCount}</span>
          </div>
          
          <div className="flex gap-2 pointer-events-auto items-center">
            {lastWinnerCache && (
              <div className="hidden sm:flex bg-gradient-to-r from-yellow-600/20 to-yellow-900/40 border border-yellow-500/30 rounded-full px-3 py-1.5 items-center gap-2 shadow-xl">
                <Trophy size={14} className="text-yellow-500" />
                <span className="text-[10px] md:text-xs font-mono text-yellow-500 font-bold uppercase">{lastWinnerCache.country}</span>
              </div>
            )}
            <input 
              type="file" 
              accept="audio/*" 
              className="hidden" 
              id="audio-upload"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  audioManager.playCustomMusic(file);
                }
              }}
            />
            <label htmlFor="audio-upload" className="bg-dark-800 hover:bg-dark-700 cursor-pointer border border-dark-600 p-2 lg:p-2.5 rounded-full transition-colors flex items-center justify-center">
              <Volume2 size={16} className="text-gray-200" title="Upload custom music" />
            </label>
            <button onClick={() => setShowSettings(true)} className="bg-dark-800 hover:bg-dark-700 border border-dark-600 p-2 md:p-2.5 rounded-full transition-colors shadow-2xl">
              <Settings size={16} className="text-gray-300" />
            </button>
            <button onClick={() => navigate('/')} className="bg-dark-800 hover:bg-dark-700 border border-dark-600 p-2 md:p-2.5 rounded-full transition-colors shadow-2xl">
              <X size={16} className="text-gray-300" />
            </button>
          </div>
        </div>

        {/* Chat & Stats Panel Floating */}
        <div className="flex justify-between items-start mt-2">
           {/* Fast scrolling text chat */}
           <div className="w-56 sm:w-72 flex-1 min-h-[60px] md:min-h-[200px] overflow-hidden chat-mask flex flex-col justify-end pointer-events-none">
              <AnimatePresence initial={false}>
                {chatMessages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, x: -10, y: 10 }}
                    animate={{ opacity: 1, x: 0, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    className={cn(
                       "flex items-center gap-1.5 md:gap-2 mb-1 drop-shadow-md text-[11px] md:text-[13px] font-bold min-w-max",
                       msg.isSystem ? "text-yellow-400" : "text-gray-300"
                    )}
                  >
                    {!msg.isSystem && <span className="text-primary-400">{msg.user}:</span>}
                    <span className={cn("truncate max-w-[200px] md:max-w-full", msg.isSystem && "bg-dark-800/80 backdrop-blur-md px-2 py-0.5 rounded border border-yellow-500/30 whitespace-nowrap")}>{msg.text}</span>
                  </motion.div>
                ))}
              </AnimatePresence>
           </div>

           {/* Mode Info & Champions */}
           <div className="flex flex-col items-end gap-3 pointer-events-auto mt-2">
              <div ref={modeDisplayRef} className="bg-gradient-to-r from-red-600 to-red-900 border border-red-500/50 rounded px-3 py-1 shadow-[0_0_15px_rgba(255,0,0,0.4)] text-white font-bold text-[10px] md:text-xs tracking-widest uppercase">
                {mode.replace('_', ' ')}
              </div>
              
              <div className="flex flex-col items-end gap-1.5 bg-dark-900/60 backdrop-blur-md p-2 rounded-xl border border-dark-700">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest pb-1 border-b border-dark-700 w-full text-right">Champions</span>
                <div className="flex flex-wrap gap-1.5 justify-end">
                  {champions.map((c, i) => (
                    <div key={i} className="w-6 h-4 rounded overflow-hidden shadow-md border border-dark-600">
                       <img src={getFlagUrl(c.code)} alt={c.name} title={c.name} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>
           </div>
        </div>
      </div>

      {/* MAIN ARENA CENTER */}
      <div className="flex-1 relative flex items-center justify-center p-2 lg:p-4 overflow-hidden w-full h-full min-h-[250px] pt-48 md:pt-32 pb-24 desktop-arena-fix">
        
        {/* PHYSICS CONTAINER */}
        <div className="relative w-full max-w-[100vmin] md:max-w-[calc(100vh-16rem)] 2xl:max-w-[800px] aspect-square place-self-center pointer-events-none" ref={containerRef}>
        
        {/* Arena Visuals Based on Mode */}
          {(mode === 'gap_exit' || mode === 'mixed_ultra' || mode === 'jump_chaos' || mode === 'auto_random') && (
            <div className="absolute inset-0">
               <div ref={bgRingRef} className="absolute top-1/2 left-1/2 w-[90%] h-[90%] border-[6px] border-solid border-red-500/80 rounded-full pointer-events-none drop-shadow-[0_0_15px_rgba(255,0,0,0.8)]" style={{ clipPath: 'polygon(0% 0%, 100% 0%, 100% 40%, 50% 50%, 100% 60%, 100% 100%, 0% 100%)' }}></div>
               <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] h-[90%] border-4 border-dashed border-dark-700/50 rounded-full pointer-events-none"></div>
            </div>
          )}
          
          {(mode === 'fast_chaos' || mode === 'spin_scatter' || mode === 'auto_random') && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] h-[90%] border-4 border-solid border-primary-500/50 bg-dark-900/10 rounded-full shadow-[0_0_50px_rgba(255,0,0,0.2)] pointer-events-none backdrop-blur-sm"></div>
          )}

          {/* Render Turbines for Jump Chaos */}
          {(mode === 'jump_chaos' || mode === 'mixed_ultra') && (
             <>
               <div ref={turbine1Ref} className="absolute w-[20%] h-[20%] pointer-events-none flex items-center justify-center z-10">
                 <div className="relative w-[150%] h-[150%] animate-[spin_2s_linear_infinite]">
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2 h-[50%] bg-gradient-to-b from-yellow-300 to-yellow-500 origin-bottom shadow-[0_0_15px_rgba(255,255,0,0.8)] rounded-t-full"></div>
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2 h-[50%] bg-gradient-to-b from-yellow-300 to-yellow-500 origin-bottom shadow-[0_0_15px_rgba(255,255,0,0.8)] rounded-t-full" style={{ transform: 'translateX(-50%) rotate(120deg)' }}></div>
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2 h-[50%] bg-gradient-to-b from-yellow-300 to-yellow-500 origin-bottom shadow-[0_0_15px_rgba(255,255,0,0.8)] rounded-t-full" style={{ transform: 'translateX(-50%) rotate(240deg)' }}></div>
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 bg-yellow-100 rounded-full shadow-[0_0_15px_#fff] border-2 border-yellow-400"></div>
                 </div>
               </div>
               <div ref={turbine2Ref} className="absolute w-[20%] h-[20%] pointer-events-none flex items-center justify-center z-10">
                 <div className="relative w-[150%] h-[150%] animate-[spin_1.8s_linear_infinite_reverse]">
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2 h-[50%] bg-gradient-to-b from-orange-300 to-orange-500 origin-bottom shadow-[0_0_15px_rgba(255,150,0,0.8)] rounded-t-full"></div>
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2 h-[50%] bg-gradient-to-b from-orange-300 to-orange-500 origin-bottom shadow-[0_0_15px_rgba(255,150,0,0.8)] rounded-t-full" style={{ transform: 'translateX(-50%) rotate(120deg)' }}></div>
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2 h-[50%] bg-gradient-to-b from-orange-300 to-orange-500 origin-bottom shadow-[0_0_15px_rgba(255,150,0,0.8)] rounded-t-full" style={{ transform: 'translateX(-50%) rotate(240deg)' }}></div>
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 bg-orange-100 rounded-full shadow-[0_0_15px_#fff] border-2 border-orange-400"></div>
                 </div>
               </div>
             </>
          )}

          {(mode === 'drop_mode' || mode === 'auto_random') && (
            <div className="absolute inset-x-[5%] top-0 bottom-[10%] border-x-4 border-b-4 border-teal-500/50 shadow-[inset_0_-20px_50px_rgba(20,184,166,0.1)] pointer-events-none rounded-b-3xl"></div>
          )}

          {/* Render Obstacles for Drop Mode */}
          {engineRef.current.activeModeReal === 'drop_mode' && engineRef.current.obstacles.map((obs, i) => (
             <div 
               key={`obs-${i}`} 
               className="absolute bg-teal-500 border border-teal-300 shadow-[0_0_10px_rgba(20,184,166,0.8)] transition-all"
               style={{
                  left: `${obs.x}%`,
                  top: `${obs.y}%`,
                  width: `${obs.r * 2}%`,
                  height: `${obs.r * 2}%`,
                  transform: 'translate(-50%, -50%) rotate(45deg)',
                  clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)'
               }}
             />
          ))}

          {/* Render Physics Bodies directly matched to engine array */}
          {engineRef.current.bodies.map(body => (
              <div 
                key={body.id}
                ref={el => { body.element = el; }}
                className="absolute pointer-events-none shadow-[0_0_15px_rgba(0,0,0,0.8)] rounded-md border border-dark-600 bg-dark-800 overflow-hidden isolate"
                style={{
                  width: `${body.radius * 2}%`,
                  height: `${body.radius * 2}%`,
                  borderRadius: '25%', // Smooth box
                }}
              >
                <img src={getFlagUrl(body.code)} className="absolute inset-0 w-full h-full object-cover" alt="" />
              </div>
          ))}

          {/* Render Explosions */}
          <AnimatePresence>
            {explosions.map(exp => (
              <motion.div
                key={exp.id}
                initial={{ scale: 0.2, opacity: 1 }}
                animate={{ scale: 3, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="absolute bg-orange-500 rounded-full blur-[2px] pointer-events-none mix-blend-screen"
                style={{
                  left: `${exp.x}%`,
                  top: `${exp.y}%`,
                  width: '8%',
                  height: '8%',
                  transform: 'translate(-50%, -50%)',
                  boxShadow: '0 0 40px 20px #ffaa00'
                }}
              />
            ))}
          </AnimatePresence>
        </div>

        {/* Action Prompt */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-auto w-full min-w-max pb-2 lg:pb-6">
           <div className="flex gap-3 md:gap-4 scale-90 sm:scale-100 lg:scale-110 uppercase">
             <button className="bg-gradient-to-t from-red-600 to-red-500 rounded-full px-4 md:px-6 lg:px-8 py-2 lg:py-3 font-bold tracking-wider shadow-[0_0_20px_rgba(255,0,0,0.4)] border border-red-400 text-white text-xs md:text-sm lg:text-base animate-[pulse_2s_infinite] flex items-center gap-1.5 md:gap-2 hover:scale-105 transition-transform">
                <span className="text-lg md:text-xl lg:text-2xl">❤️</span> LIKE
             </button>
             <button className="bg-gradient-to-t from-blue-600 to-blue-500 rounded-full px-4 md:px-6 lg:px-8 py-2 lg:py-3 font-bold tracking-wider shadow-[0_0_20px_rgba(0,100,255,0.4)] border border-blue-400 text-white text-xs md:text-sm lg:text-base animate-[pulse_2s_infinite] flex items-center gap-1.5 md:gap-2 hover:scale-105 transition-transform" style={{ animationDelay: '1s' }}>
                <span className="text-lg md:text-xl lg:text-2xl">🔔</span> SUBSCRIBE
             </button>
           </div>
           <p className="text-gray-400 text-[9px] md:text-[10px] lg:text-xs font-mono tracking-[0.2em] uppercase text-center mt-1 lg:mt-3 bg-dark-900/60 backdrop-blur-md px-3 lg:px-4 py-1 lg:py-1.5 rounded-full border border-dark-700/50">
             Support your favorite country!
           </p>
        </div>

      </div>

      {/* WINNER OVERLAY */}
      <AnimatePresence>
        {winner && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 z-[100] bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center pointer-events-auto"
          >
            <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={{ type: 'spring' }} className="flex flex-col items-center">
              <h1 className="text-5xl md:text-7xl font-display font-black text-white uppercase tracking-widest leading-none mb-8 glow-text-red">VICTORY</h1>
              <div className="w-56 h-40 rounded-xl overflow-hidden shadow-[0_0_60px_rgba(255,42,42,0.6)] border-4 border-red-500 relative">
                 <img src={getFlagUrl(winner.code)} alt="" className="w-full h-full object-cover" />
                 <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
              </div>
              <h2 className="text-4xl font-bold text-white mt-8 uppercase tracking-widest">{winner.name}</h2>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* BOTTOM ELIMINATED ZONE */}
      <div className="shrink-0 z-30 pointer-events-auto border-t-2 border-dark-700 bg-dark-900/95 backdrop-blur-xl h-20 md:h-28 flex flex-col justify-center px-4 overflow-hidden relative shadow-[0_-10px_30px_rgba(0,0,0,0.8)]">
        <p className="absolute top-1 md:top-2 left-4 text-[10px] sm:text-xs font-mono text-red-500 font-bold tracking-widest uppercase">
           Eliminated ({eliminatedQueue.length})
        </p>
        <div className="flex gap-2.5 items-center overflow-x-auto pt-5 pb-2 no-scrollbar scroll-smooth">
          <AnimatePresence>
            {eliminatedQueue.map((b) => (
               <motion.div 
                 key={b.id}
                 initial={{ opacity: 0, scale: 0.5, x: -20 }}
                 animate={{ opacity: 1, scale: 1, x: 0 }}
                 className="flex-shrink-0 w-14 h-10 md:w-16 md:h-12 rounded-md border-2 border-dark-600 overflow-hidden relative opacity-60 grayscale hover:grayscale-0 hover:opacity-100 hover:scale-110 hover:shadow-[0_0_15px_rgba(255,0,0,0.6)] hover:border-red-500 transition-all duration-300 cursor-pointer z-0 hover:z-10"
               >
                 <img src={getFlagUrl(b.code)} className="w-full h-full object-cover" alt="" title={b.name} />
               </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-dark-900 to-transparent pointer-events-none"></div>
      </div>
    </div>
  );
}
