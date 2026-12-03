import React from 'react';
import { Zap, ShieldCheck, Leaf } from 'lucide-react';

export const AppLoadingScreen: React.FC = () => {
  return (
    <div className="fixed inset-0 z-50 bg-stone-50 text-stone-900 flex flex-col items-center justify-between p-6 select-none font-sans">
      <div className="flex-1 flex flex-col items-center justify-center space-y-6 text-center">
        
        {/* Animated Natural Logo Emblem */}
        <div className="relative">
          {/* Outer glowing halo */}
          <div className="absolute -inset-4 rounded-3xl bg-emerald-200/50 blur-xl animate-pulse" />
          <div className="absolute -inset-1 rounded-2xl bg-emerald-300/40 opacity-50 animate-ping duration-1000" />
          
          {/* Central Botanical Emerald Box */}
          <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white flex items-center justify-center font-black text-4xl shadow-xl shadow-emerald-700/20 border border-emerald-500/30 transform hover:scale-105 transition-transform">
            W
          </div>
        </div>

        {/* Branding & App Title */}
        <div className="space-y-1.5 max-w-sm">
          <div className="text-3xl font-black font-display tracking-tight text-emerald-950 flex items-center justify-center gap-2">
            WorkLink
          </div>
          <p className="text-xs text-stone-500 font-mono tracking-wide">
            India Nearby Daily Jobs & Wage Portal
          </p>
        </div>

        {/* Loading Spinner & Status Bar */}
        <div className="w-56 space-y-3 pt-4">
          <div className="relative w-full h-2 bg-stone-200 rounded-full overflow-hidden">
            <div className="absolute top-0 bottom-0 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-500 rounded-full w-1/2 animate-[loading_1.5s_ease-in-out_infinite]" />
          </div>
          
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-emerald-800 font-medium">
            <Leaf className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
            <span>Connecting to daily job opportunities...</span>
          </div>
        </div>

      </div>

      {/* Footer Credentials */}
      <div className="flex items-center gap-2 text-stone-500 text-xs py-2 border-t border-stone-200 w-full justify-center">
        <ShieldCheck className="w-4 h-4 text-emerald-600" />
        <span>Aadhaar eKYC Verified · Instant UPI Wage Payouts</span>
      </div>
    </div>
  );
};
