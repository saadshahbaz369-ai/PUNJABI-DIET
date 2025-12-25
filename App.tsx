
import React, { useState, useMemo, useEffect } from 'react';
import { UserData, Gender, ActivityLevel, UnitSystem, CalculationResult, WeightGoal, LossPace } from './types';
import { ACTIVITY_FACTORS, PUNJABI_FOOD_CALORIES } from './constants';
import { getAIHealthInsights } from './services/geminiService';

const STORAGE_KEY = 'punjabidiet_v_dark_v2';

export default function App() {
  const [userData, setUserData] = useState<UserData>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return {
      age: 30, weight: 75, height: 175, heightFeet: 5, heightInches: 10,
      gender: Gender.MALE, activityLevel: ActivityLevel.MODERATELY_ACTIVE,
      unitSystem: UnitSystem.METRIC, goal: WeightGoal.LOSS, targetWeightLoss: 10, lossPace: LossPace.MODERATE,
      rotiWeight: 35, usesGheeOnRoti: false, currentRotiIntake: 6,
      currentDalIntake: 1, currentEggIntake: 0, currentPaneerIntake: 0,
      currentVegIntake: 1, currentRiceIntake: 0, currentExtraGheeIntake: 0
    };
  });

  const [aiInsights, setAiInsights] = useState<string | null>(null);
  const [loadingAI, setLoadingAI] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(userData));
  }, [userData]);

  const caloriesPerRoti = useMemo(() => {
    const base = userData.rotiWeight * PUNJABI_FOOD_CALORIES.ROTI_BASE_KCAL_PER_G;
    return userData.usesGheeOnRoti ? base + PUNJABI_FOOD_CALORIES.GHEE_KCAL_PER_TSP : base;
  }, [userData.rotiWeight, userData.usesGheeOnRoti]);

  const currentTotalIntake = useMemo(() => {
    return (userData.currentRotiIntake * caloriesPerRoti) +
           (userData.currentDalIntake * PUNJABI_FOOD_CALORIES.DAL_KCAL_PER_PLATE) +
           (userData.currentPaneerIntake * PUNJABI_FOOD_CALORIES.PANEER_CURRY_KCAL_PER_CUP) +
           (userData.currentVegIntake * PUNJABI_FOOD_CALORIES.MIXED_VEG_KCAL_PER_PLATE) +
           (userData.currentEggIntake * PUNJABI_FOOD_CALORIES.EGG_KCAL_PER_QTY) +
           (userData.currentRiceIntake * PUNJABI_FOOD_CALORIES.RICE_KCAL_PER_PLATE) +
           (userData.currentExtraGheeIntake * PUNJABI_FOOD_CALORIES.GHEE_KCAL_PER_TSP);
  }, [userData, caloriesPerRoti]);

  const metabolicResults = useMemo((): CalculationResult => {
    let weightKg = userData.weight;
    let heightCm = userData.height;
    if (userData.unitSystem === UnitSystem.IMPERIAL) {
      weightKg = userData.weight * 0.453592;
      heightCm = (userData.heightFeet * 12 + userData.heightInches) * 2.54;
    }
    const bmr = userData.gender === Gender.MALE 
      ? 88.36 + (13.4 * weightKg) + (4.8 * heightCm) - (5.7 * userData.age)
      : 447.6 + (9.2 * weightKg) + (3.1 * heightCm) - (4.3 * userData.age);
    return { bmr, tdee: bmr * ACTIVITY_FACTORS[userData.activityLevel] };
  }, [userData]);

  const bmiData = useMemo(() => {
    let weightKg = userData.weight;
    let heightM = userData.height / 100;
    if (userData.unitSystem === UnitSystem.IMPERIAL) {
      weightKg = userData.weight * 0.453592;
      heightM = ((userData.heightFeet * 12) + userData.heightInches) * 0.0254;
    }
    const bmi = weightKg / (heightM * heightM);
    if (bmi < 18.5) return { val: bmi.toFixed(1), label: 'Underweight', color: 'text-blue-400', bg: 'bg-blue-900/10', border: 'border-blue-500/30' };
    if (bmi >= 25 && bmi < 30) return { val: bmi.toFixed(1), label: 'Overweight', color: 'text-amber-400', bg: 'bg-amber-900/10', border: 'border-amber-500/30' };
    if (bmi >= 30) return { val: bmi.toFixed(1), label: 'Obese Status', color: 'text-red-400', bg: 'bg-red-900/10', border: 'border-red-500/30' };
    return { val: bmi.toFixed(1), label: 'Healthy & Balanced', color: 'text-emerald-400', bg: 'bg-emerald-900/10', border: 'border-emerald-500/30' };
  }, [userData]);

  const targetPlan = useMemo(() => {
    let adjustment = 0;
    let weeklyLoss = 0;
    if (userData.goal === WeightGoal.LOSS) {
      if (userData.lossPace === LossPace.SLOW) { adjustment = -250; weeklyLoss = 0.25; }
      else if (userData.lossPace === LossPace.MODERATE) { adjustment = -500; weeklyLoss = 0.5; }
      else if (userData.lossPace === LossPace.AGGRESSIVE) { adjustment = -750; weeklyLoss = 0.75; }
    } else if (userData.goal === WeightGoal.GAIN) adjustment = 500;
    
    const target = Math.max(1200, metabolicResults.tdee + adjustment);
    const rotiShare = target * 0.40;
    const recommendedRotis = Math.floor(rotiShare / caloriesPerRoti);

    return {
      kcal: Math.round(target),
      rotis: recommendedRotis,
      weeks: weeklyLoss > 0 ? Math.ceil(userData.targetWeightLoss / weeklyLoss) : 0
    };
  }, [metabolicResults.tdee, userData.goal, userData.lossPace, userData.targetWeightLoss, caloriesPerRoti]);

  const auditStatus = (diff: number, threshold: number) => {
    if (diff > threshold) return { status: 'Extra', color: 'text-red-400', bg: 'bg-red-900/10', border: 'border-red-500/30', msg: 'Eating more than needed.' };
    if (diff < -threshold) return { status: 'Less', color: 'text-blue-400', bg: 'bg-blue-900/10', border: 'border-blue-500/30', msg: 'Eating fewer than needed.' };
    return { status: 'Perfect', color: 'text-emerald-400', bg: 'bg-emerald-900/10', border: 'border-emerald-500/30', msg: 'Intake is just right!' };
  };

  const calorieAudit = useMemo(() => auditStatus(currentTotalIntake - targetPlan.kcal, 100), [currentTotalIntake, targetPlan.kcal]);
  const rotiAudit = useMemo(() => auditStatus(userData.currentRotiIntake - targetPlan.rotis, 1), [userData.currentRotiIntake, targetPlan.rotis]);

  const handleInput = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target as HTMLInputElement;
    const checked = (e.target as HTMLInputElement).checked;
    setUserData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : (type === 'number' ? parseFloat(value) || 0 : value)
    }));
  };

  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 relative">
      <div className="max-w-7xl mx-auto">
        {/* Header Section */}
        <header className="mb-24 text-center relative z-10">
          <div className="inline-flex items-center px-8 py-3 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 text-white text-[11px] font-black uppercase tracking-[0.4em] shadow-[0_0_30px_rgba(255,153,51,0.4)] mb-10 transform hover:scale-105 transition-all cursor-default">
            Authentic Punjabi Health Strategy
          </div>
          <h1 className="text-8xl md:text-9xl font-black tracking-tighter text-white leading-none mb-8 font-display drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)]">
            PunjabiDiet<span className="text-orange-500">.AI</span>
          </h1>
          <p className="text-2xl md:text-3xl text-slate-400 max-w-4xl mx-auto font-medium italic leading-relaxed drop-shadow">
            "Eat well, live strong." Precision tracking for the heart and soul of the Punjab.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start relative z-10">
          {/* Inputs Section (Left) */}
          <div className="lg:col-span-4 space-y-12">
            {/* Body Profile Card */}
            <div className="glass-card rounded-[4rem] p-12 overflow-hidden relative">
              <h2 className="text-3xl font-black text-white mb-10 flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-orange-500/10 text-orange-400 flex items-center justify-center shadow-inner border border-orange-500/20">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                </div>
                Your Stats
              </h2>

              <div className="space-y-10">
                {/* Gender & Units Toggles */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Gender</label>
                    <div className="flex bg-white/5 rounded-2xl p-1 border border-white/5">
                      {Object.values(Gender).map(g => (
                        <button
                          key={g}
                          onClick={() => setUserData(p => ({ ...p, gender: g }))}
                          className={`flex-1 py-3 text-[10px] font-black rounded-xl transition-all ${userData.gender === g ? 'bg-white text-black' : 'text-slate-500 hover:text-white'}`}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Units</label>
                    <div className="flex bg-white/5 rounded-2xl p-1 border border-white/5">
                      {Object.values(UnitSystem).map(u => (
                        <button
                          key={u}
                          onClick={() => setUserData(p => ({ ...p, unitSystem: u }))}
                          className={`flex-1 py-3 text-[10px] font-black rounded-xl transition-all ${userData.unitSystem === u ? 'bg-white text-black' : 'text-slate-500 hover:text-white'}`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Core Metrics */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Age</label>
                    <input type="number" name="age" value={userData.age || ''} onChange={handleInput} className="w-full bg-white/5 border border-white/10 rounded-2xl p-5 font-black text-white outline-none focus:border-orange-500 transition-all text-xl" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Weight ({userData.unitSystem === UnitSystem.METRIC ? 'kg' : 'lbs'})</label>
                    <input type="number" name="weight" value={userData.weight || ''} onChange={handleInput} className="w-full bg-white/5 border border-white/10 rounded-2xl p-5 font-black text-white outline-none focus:border-orange-500 transition-all text-xl" />
                  </div>
                </div>

                {/* Height Metrics (Metric or Imperial) */}
                <div className="p-6 bg-white/5 border border-white/10 rounded-[2.5rem] shadow-inner">
                  {userData.unitSystem === UnitSystem.METRIC ? (
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Height (cm)</label>
                      <input type="number" name="height" value={userData.height || ''} onChange={handleInput} className="w-full bg-black/40 border border-white/10 rounded-2xl p-5 font-black text-white outline-none focus:border-orange-500 transition-all text-xl" />
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Feet</label>
                        <input type="number" name="heightFeet" value={userData.heightFeet || ''} onChange={handleInput} className="w-full bg-black/40 border border-white/10 rounded-2xl p-5 font-black text-white outline-none focus:border-orange-500 transition-all text-xl" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Inches</label>
                        <input type="number" name="heightInches" value={userData.heightInches || ''} onChange={handleInput} className="w-full bg-black/40 border border-white/10 rounded-2xl p-5 font-black text-white outline-none focus:border-orange-500 transition-all text-xl" />
                      </div>
                    </div>
                  )}
                </div>

                {/* Activity Level */}
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Daily Activity</label>
                  <select name="activityLevel" value={userData.activityLevel} onChange={handleInput} className="w-full bg-white/5 border border-white/10 rounded-[2rem] p-6 font-black text-white outline-none focus:border-orange-500 transition-all cursor-pointer">
                    {Object.values(ActivityLevel).map(level => <option key={level} value={level} className="bg-zinc-900">{level}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4">Goal Path</label>
                  <div className="grid grid-cols-3 gap-3">
                    {Object.values(WeightGoal).map((g) => (
                      <button
                        key={g}
                        onClick={() => setUserData(p => ({ ...p, goal: g }))}
                        className={`py-5 px-1 text-[10px] font-black rounded-3xl border-2 transition-all duration-500 ${userData.goal === g ? 'bg-orange-500 border-orange-500 text-white shadow-lg' : 'bg-white/5 border-white/5 text-slate-500 hover:border-white/20'}`}
                      >
                        {g.split(' ')[1] || g}
                      </button>
                    ))}
                  </div>
                </div>

                {userData.goal === WeightGoal.LOSS && (
                   <div className="grid grid-cols-2 gap-6 p-8 bg-orange-500/5 rounded-[3rem] border border-orange-500/20 animate-in slide-in-from-top-4 duration-700 shadow-inner">
                    <div>
                      <label className="block text-[10px] font-black text-orange-400 uppercase tracking-widest mb-3">Target Loss</label>
                      <input type="number" name="targetWeightLoss" value={userData.targetWeightLoss || ''} onChange={handleInput} className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 font-black text-white outline-none focus:border-orange-500 transition-all" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-orange-400 uppercase tracking-widest mb-3">Loss Pace</label>
                      <select name="lossPace" value={userData.lossPace} onChange={handleInput} className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 font-black text-[10px] text-white outline-none cursor-pointer focus:border-orange-500 transition-all">
                        {Object.values(LossPace).map(pace => <option key={pace} value={pace} className="bg-zinc-900">{pace}</option>)}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Food Intake Card */}
            <div className="glass-card rounded-[4rem] p-12">
              <h2 className="text-3xl font-black text-white mb-10 flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shadow-inner border border-emerald-500/20">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
                </div>
                The Kitchen
              </h2>

              <div className="space-y-10">
                <div className="p-8 bg-emerald-500/5 rounded-[3.5rem] border border-emerald-500/20 space-y-6">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-[11px] font-black text-emerald-400 uppercase tracking-[0.2em]">Roti Weight</span>
                    <span className="text-xl font-black text-emerald-500">{userData.rotiWeight}g</span>
                  </div>
                  <input type="range" name="rotiWeight" min="20" max="80" step="1" value={userData.rotiWeight} onChange={handleInput} className="w-full accent-emerald-500 h-2 bg-white/10 rounded-lg appearance-none cursor-pointer hover:accent-emerald-400" />
                  <label className="flex items-center gap-4 cursor-pointer group">
                    <div className={`w-8 h-8 rounded-xl border-2 flex items-center justify-center transition-all ${userData.usesGheeOnRoti ? 'bg-emerald-500 border-emerald-500' : 'bg-transparent border-white/20'}`}>
                       {userData.usesGheeOnRoti && <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>}
                    </div>
                    <input type="checkbox" name="usesGheeOnRoti" checked={userData.usesGheeOnRoti} onChange={handleInput} className="hidden" />
                    <span className="text-sm font-black text-slate-300 uppercase tracking-widest group-hover:text-emerald-400 transition-colors">Pure Desi Ghee (+45 KC)</span>
                  </label>
                </div>

                <div className="space-y-4">
                  {[
                    { label: 'Rotis (qty)', name: 'currentRotiIntake', icon: '🍞' },
                    { label: 'Dal (plates)', name: 'currentDalIntake', icon: '🍲' },
                    { label: 'Paneer (cups)', name: 'currentPaneerIntake', icon: '🥘' },
                    { label: 'Sabzi (plates)', name: 'currentVegIntake', icon: '🥗' },
                    { label: 'Eggs (qty)', name: 'currentEggIntake', icon: '🍳' },
                    { label: 'Rice (plates)', name: 'currentRiceIntake', icon: '🍚' },
                    { label: 'Tadka (tsp)', name: 'currentExtraGheeIntake', icon: '🧈' },
                  ].map(field => (
                    <div key={field.name} className="flex items-center justify-between p-6 bg-white/5 rounded-[2.5rem] hover:bg-white/10 transition-all border border-white/5 group shadow-sm">
                      <div className="flex items-center gap-4">
                        <span className="text-3xl transform group-hover:scale-110 transition-transform">{field.icon}</span>
                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest group-hover:text-white transition-colors">{field.label}</p>
                      </div>
                      <input type="number" name={field.name} value={(userData as any)[field.name]} onChange={handleInput} className="w-24 bg-black/40 border border-white/10 rounded-2xl p-4 font-black text-center text-white outline-none focus:border-emerald-500 transition-all text-xl" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Results Section (Right) */}
          <div className="lg:col-span-8 space-y-12 animate-in slide-in-from-right-12 duration-1000">
            {/* Top Row: Status Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              {/* BMI Card */}
              <div className={`p-12 rounded-[5rem] border-2 shadow-2xl flex flex-col justify-between transition-all duration-700 hover:translate-y-[-8px] ${bmiData.bg} ${bmiData.border} backdrop-blur-xl relative overflow-hidden group`}>
                <div className="absolute top-0 right-0 w-40 h-40 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl"></div>
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-8">
                    <span className={`text-[11px] font-black uppercase tracking-[0.5em] ${bmiData.color}`}>Status Check</span>
                    <div className={`w-4 h-4 rounded-full animate-ping ${bmiData.color.replace('text', 'bg')}`}></div>
                  </div>
                  <h3 className={`text-6xl font-black tracking-tighter mb-4 font-display ${bmiData.color} drop-shadow-lg`}>{bmiData.label}</h3>
                  <p className={`font-black text-2xl ${bmiData.color} opacity-80`}>BMI Score: {bmiData.val}</p>
                </div>
                {targetPlan.weeks > 0 && (
                   <div className="mt-12 p-8 bg-black/20 rounded-[3rem] border border-white/10 shadow-inner group-hover:bg-black/30 transition-all">
                      <p className={`text-[11px] font-black uppercase mb-3 ${bmiData.color} tracking-[0.3em]`}>Success Timeline</p>
                      <p className="text-4xl font-black text-white font-display">~{targetPlan.weeks} Weeks</p>
                   </div>
                )}
              </div>

              {/* Roti Audit Card */}
              <div className={`p-12 rounded-[5rem] border-2 shadow-2xl flex flex-col justify-between transition-all duration-700 hover:translate-y-[-8px] ${rotiAudit.bg} ${rotiAudit.border} backdrop-blur-xl relative group`}>
                <div className="absolute top-0 right-0 p-8 text-5xl opacity-20 grayscale group-hover:grayscale-0 group-hover:rotate-12 transition-all">🫓</div>
                <div className="relative z-10">
                   <div className="flex justify-between items-start mb-8">
                     <span className={`text-[11px] font-black uppercase tracking-[0.5em] ${rotiAudit.color}`}>Roti Strategy</span>
                   </div>
                   <h3 className={`text-6xl font-black tracking-tighter mb-4 font-display ${rotiAudit.color} drop-shadow-lg`}>{rotiAudit.status}</h3>
                   <p className={`font-black text-2xl ${rotiAudit.color} opacity-80 leading-snug`}>{rotiAudit.msg}</p>
                </div>
                <div className="mt-12 grid grid-cols-2 gap-6 relative z-10">
                  <div className="p-8 bg-black/40 rounded-[3rem] text-center border border-white/5 shadow-2xl">
                     <p className="text-[10px] font-black text-slate-500 uppercase mb-3 tracking-widest">Target</p>
                     <p className={`text-5xl font-black ${rotiAudit.color}`}>{targetPlan.rotis}</p>
                     <p className="text-[9px] font-bold text-slate-500 uppercase mt-2">Recommended</p>
                  </div>
                  <div className="p-8 bg-black/40 rounded-[3rem] text-center border border-white/5 shadow-2xl">
                     <p className="text-[10px] font-black text-slate-500 uppercase mb-3 tracking-widest">Today</p>
                     <p className={`text-5xl font-black ${rotiAudit.color}`}>{userData.currentRotiIntake}</p>
                     <p className="text-[9px] font-bold text-slate-500 uppercase mt-2">Current</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Total Energy Dashboard */}
            <div className={`p-16 rounded-[6rem] border-2 shadow-[0_40px_100px_rgba(0,0,0,0.5)] flex flex-col lg:flex-row items-center justify-between gap-16 transition-all duration-1000 backdrop-blur-3xl relative overflow-hidden group ${calorieAudit.bg} ${calorieAudit.border}`}>
               <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-white/5 rounded-full blur-3xl group-hover:bg-white/10 transition-all duration-1000"></div>
               <div className="text-center lg:text-left flex-1 relative z-10">
                  <span className={`text-[13px] font-black uppercase tracking-[0.7em] mb-8 block ${calorieAudit.color}`}>Metabolic Balance Dashboard</span>
                  <h3 className={`text-8xl font-black tracking-tighter mb-8 font-display ${calorieAudit.color} drop-shadow-2xl`}>{calorieAudit.status}</h3>
                  <p className={`text-3xl font-bold opacity-80 ${calorieAudit.color} max-w-xl leading-relaxed`}>{calorieAudit.msg}</p>
               </div>
               <div className="flex flex-col sm:flex-row gap-8 w-full lg:w-auto relative z-10">
                  <div className="bg-black/60 p-12 rounded-[4.5rem] shadow-2xl border border-white/5 text-center flex-1 lg:w-72 hover:border-white/20 transition-all group/stat">
                     <p className="text-[11px] font-black text-slate-500 uppercase tracking-[0.3em] mb-4">Goal Target</p>
                     <p className="text-6xl font-black text-white font-display group-hover:text-emerald-400 transition-colors">{targetPlan.kcal}</p>
                     <p className="text-[11px] font-black text-slate-500 uppercase mt-4">KCAL / DAY</p>
                  </div>
                  <div className="bg-black/60 p-12 rounded-[4.5rem] shadow-2xl border border-white/5 text-center flex-1 lg:w-72 hover:border-white/20 transition-all group/stat">
                     <p className="text-[11px] font-black text-slate-500 uppercase tracking-[0.3em] mb-4">Total Intake</p>
                     <p className="text-6xl font-black text-white font-display group-hover:text-orange-400 transition-colors">{Math.round(currentTotalIntake)}</p>
                     <p className="text-[11px] font-black text-slate-500 uppercase mt-4">KCAL / DAY</p>
                  </div>
               </div>
            </div>

            {/* AI Action Area */}
            {!aiInsights ? (
              <button
                onClick={async () => {
                  setLoadingAI(true);
                  try {
                    const res = await getAIHealthInsights(userData, metabolicResults);
                    setAiInsights(res);
                  } finally { setLoadingAI(false); }
                }}
                disabled={loadingAI}
                className="w-full bg-white text-black hover:bg-orange-500 hover:text-white p-20 rounded-[6rem] font-black transition-all duration-700 flex items-center justify-center gap-12 shadow-[0_40px_100px_rgba(255,255,255,0.1)] disabled:opacity-50 group active:scale-95"
              >
                {loadingAI ? (
                  <div className="flex flex-col items-center gap-8">
                    <div className="animate-spin h-20 w-20 border-[8px] border-black border-t-transparent rounded-full group-hover:border-white" />
                    <span className="text-2xl tracking-[0.6em] uppercase">Processing Tradition...</span>
                  </div>
                ) : (
                  <>
                    <div className="p-8 bg-black rounded-[3rem] group-hover:bg-white group-hover:scale-125 transition-all duration-700">
                       <svg className="w-16 h-16 text-orange-500 group-hover:text-orange-600" fill="currentColor" viewBox="0 0 20 20"><path d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" /></svg>
                    </div>
                    <div className="text-left">
                       <span className="block text-5xl font-black tracking-tighter uppercase font-display leading-none">Desi Plate Audit</span>
                       <span className="block text-[12px] tracking-[0.8em] uppercase opacity-40 mt-4 group-hover:opacity-80 transition-opacity">AI Powered Metabolic Science</span>
                    </div>
                  </>
                )}
              </button>
            ) : (
              <div className="bg-white/5 border border-white/10 p-16 md:p-24 rounded-[7rem] shadow-3xl relative overflow-hidden animate-in fade-in zoom-in duration-1000 backdrop-blur-3xl">
                <div className="absolute top-0 right-0 p-16 opacity-5 rotate-12 pointer-events-none">
                   <svg className="w-96 h-96 text-orange-500" fill="currentColor" viewBox="0 0 20 20"><path d="M10 2a8 8 0 100 16 8 8 0 000-16zm1 11H9v-2h2v2zm0-4H9V5h2v4z"/></svg>
                </div>
                
                <div className="flex flex-col md:flex-row items-center gap-12 mb-20 border-b border-white/10 pb-16 relative z-10">
                  <div className="p-10 bg-orange-500 text-white rounded-[4rem] shadow-3xl shadow-orange-500/30 transform rotate-[-8deg] hover:rotate-0 transition-transform">
                    <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                  </div>
                  <div className="text-center md:text-left">
                    <h3 className="text-7xl font-black tracking-tighter font-display text-white">Success Strategy</h3>
                    <p className="text-orange-400 text-[12px] font-black uppercase tracking-[0.8em] mt-5">Cultural Wisdom • Advanced AI</p>
                  </div>
                </div>

                <div className="prose prose-invert max-w-none space-y-14 relative z-10 text-slate-300">
                  {aiInsights.split('\n').filter(l => l.trim()).map((line, i) => {
                    if (line.trim().startsWith('#')) return <h4 key={i} className="text-5xl font-black text-white mt-24 mb-12 first:mt-0 tracking-tight font-display border-b border-white/5 pb-6">{line.replace(/#/g, '')}</h4>;
                    if (line.trim().startsWith('-') || line.trim().startsWith('*')) return <li key={i} className="text-white ml-8 font-bold border-l-4 border-orange-500/40 pl-12 py-8 list-none transition-all hover:border-orange-500 hover:bg-white/5 rounded-r-[3rem] text-3xl mb-6 shadow-xl leading-relaxed">{line.replace(/^[-*]\s?/, '')}</li>;
                    return <p key={i} className="text-2xl font-medium leading-loose text-justify opacity-80">{line}</p>;
                  })}
                </div>

                <button onClick={() => setAiInsights(null)} className="absolute top-16 right-16 p-10 rounded-full hover:bg-white/5 transition-all text-slate-600 hover:text-white group">
                  <svg className="w-14 h-14 group-hover:rotate-180 transition-transform duration-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
            )}

            {/* Suggestion Tiles */}
             <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
                  {[
                    { label: 'Rotis', val: targetPlan.rotis, icon: '🫓', unit: 'Qty' },
                    { label: 'Dal', val: 1, icon: '🍲', unit: 'Plate' },
                    { label: 'Paneer', val: 1, icon: '🥘', unit: 'Cup' },
                    { label: 'Rice', val: 1, icon: '🍚', unit: 'Plate' }
                  ].map(item => (
                    <div key={item.label} className="glass-card p-10 rounded-[4rem] text-center transform hover:scale-110 transition-all duration-500 cursor-default group">
                      <div className="text-5xl mb-6 transform group-hover:rotate-12 transition-transform">{item.icon}</div>
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">{item.label}</p>
                      <p className="text-6xl font-black text-white font-display mb-1">{item.val}</p>
                      <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">{item.unit}</p>
                    </div>
                  ))}
             </div>
          </div>
        </div>

        {/* Traditional Footer */}
        <footer className="mt-48 pb-32 text-center border-t border-white/5 pt-32 relative z-10">
          <p className="text-slate-500 text-[12px] font-black uppercase tracking-[1em] mb-20 animate-pulse">Integrity • Science • Taste</p>
          <div className="flex flex-wrap justify-center gap-x-24 gap-y-16">
            {[
              { l: 'Wheat Roti', v: '3.4 KC/G', i: '🌾' },
              { l: 'Protein Dal', v: '200 KC/Pl', i: '🍲' },
              { l: 'Rich Paneer', v: '300 KC/Cu', i: '🥘' },
              { l: 'Green Sabzi', v: '150 KC/Pl', i: '🥦' },
              { l: 'Steamed Rice', v: '200 KC/Pl', i: '🍚' },
              { l: 'Pure Ghee', v: '45 KC/Ts', i: '🧈' }
            ].map(f => (
              <div key={f.l} className="group relative">
                <div className="absolute -top-16 left-1/2 -translate-x-1/2 text-5xl opacity-0 group-hover:opacity-100 transition-all duration-500 group-hover:-top-20 pointer-events-none">{f.i}</div>
                <span className="block text-slate-500 text-[10px] font-black uppercase tracking-[0.3em] mb-3 group-hover:text-orange-500 transition-colors">{f.l}</span>
                <span className="text-white font-black text-2xl font-display">{f.v}</span>
              </div>
            ))}
          </div>
          <p className="mt-32 text-slate-600 text-[10px] font-black uppercase tracking-[0.6em]">Built with ❤️ for the Punjab • PunjabiDiet.AI © 2025</p>
        </footer>
      </div>
    </div>
  );
}
