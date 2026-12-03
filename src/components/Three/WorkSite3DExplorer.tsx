/**
 * @file WorkSite3DExplorer.tsx
 * @description Full-viewport Three.js 3D Interactive Worksite & Skill Hub.
 * Adheres strictly to WebGL HUD discipline: isolated canvas mount, zero backdrop-filter
 * over WebGL, zero pulsing dots, compact corner title, and collapsible bottom dock <= 15% height.
 */

import React, { useEffect, useRef, useState } from 'react';
import { useWorkLink } from '../../context/WorkLinkContext';
import type { JobCategory } from '../../types';
import {
  mountWorkSiteScene,
  type CameraPresetKey,
  type WorkSiteSceneController,
} from '../../three/sceneEngine';
import type { WorkSectorId } from '../../three/proceduralModels';
import {
  X,
  Sun,
  Moon,
  Play,
  Pause,
  ChevronDown,
  ChevronUp,
  Box,
  ArrowRight,
} from 'lucide-react';

const SECTOR_TO_CATEGORY: Record<WorkSectorId, JobCategory> = {
  Construction: 'Construction',
  Warehouse: 'Warehouse',
  Delivery: 'Delivery',
  Safety: 'Security',
};

export const WorkSite3DExplorer: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const { jobs, setPortalMode, setSelectedCategory, setViewMode, showToast } = useWorkLink();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<WorkSiteSceneController | null>(null);

  const [activePreset, setActivePreset] = useState<CameraPresetKey>('overview');
  const [lightingMode, setLightingMode] = useState<'daylight' | 'dusk'>('dusk');
  const [motionEnabled, setMotionEnabled] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [selectedSector, setSelectedSector] = useState<{
    id: WorkSectorId;
    label: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;

    const controller = mountWorkSiteScene(canvasRef.current, (sector, label) => {
      setSelectedSector({ id: sector, label });
      setActivePreset(sector);
    });
    controllerRef.current = controller;

    const onResize = () => controller.resize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      controller.dispose();
      controllerRef.current = null;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSelectPreset = (preset: CameraPresetKey) => {
    setActivePreset(preset);
    controllerRef.current?.setPreset(preset);
    if (preset === 'overview') {
      setSelectedSector(null);
    } else {
      const labelMap: Record<WorkSectorId, string> = {
        Construction: 'Tower Crane & Construction Rig',
        Warehouse: 'Warehouse & Fulfillment Hub',
        Delivery: 'Delivery & Logistics Fleet',
        Safety: 'Worker Check-In & Safety Kiosk',
      };
      setSelectedSector({ id: preset, label: labelMap[preset] });
    }
  };

  const toggleLighting = () => {
    const next = lightingMode === 'dusk' ? 'daylight' : 'dusk';
    setLightingMode(next);
    controllerRef.current?.setLightingMode(next);
  };

  const toggleMotion = () => {
    const next = !motionEnabled;
    setMotionEnabled(next);
    controllerRef.current?.setMotionEnabled(next);
  };

  const activeCategory = selectedSector ? SECTOR_TO_CATEGORY[selectedSector.id] : 'All';
  const sectorJobs =
    activeCategory === 'All'
      ? jobs
      : jobs.filter((j) => j.category === activeCategory);
  const avgPay =
    sectorJobs.length > 0
      ? Math.round(sectorJobs.reduce((acc, j) => acc + j.payRateInr, 0) / sectorJobs.length)
      : 850;

  const handleFilterSector = () => {
    if (!selectedSector) return;
    const cat = SECTOR_TO_CATEGORY[selectedSector.id];
    setPortalMode('worker');
    setSelectedCategory(cat);
    setViewMode('list');
    showToast(`Filtered jobs to ${cat} sector`, 'info');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950"
      role="dialog"
      aria-label="WorkLink 3D Worksite Explorer"
    >
      {/* Isolated WebGL Viewport Canvas */}
      <canvas ref={canvasRef} className="w-full h-full block cursor-grab active:cursor-grabbing" />

      {/* Compact Top-Left Corner Title Only */}
      <div
        className="fixed top-4 left-4 z-10 px-3.5 py-2 rounded-xl border border-slate-700/80 text-white pointer-events-auto"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.88)' }}
      >
        <div className="flex items-center gap-2 text-xs font-bold font-display">
          <Box className="w-4 h-4 text-emerald-400" />
          <span>WorkLink 3D Site Hub</span>
        </div>
        <div className="text-[11px] text-slate-300 mt-0.5">
          Drag to orbit · Click any 3D zone to inspect shifts
        </div>
      </div>

      {/* Top-Right Close Button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close 3D Explorer"
        className="fixed top-4 right-4 z-10 p-2.5 rounded-xl border border-slate-700/80 text-slate-100 hover:bg-slate-800 transition-colors"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.88)' }}
      >
        <X className="w-5 h-5" />
      </button>

      {/* Collapsible Bottom Control Dock (<= 15% height, NO backdrop-filter) */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(94vw,860px)]">
        <div
          className="rounded-2xl border border-slate-700/90 text-white shadow-2xl px-3.5 py-2.5"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Camera Presets */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'overview', label: 'Site Overview' },
                  { id: 'Construction', label: 'Construction' },
                  { id: 'Warehouse', label: 'Warehouse' },
                  { id: 'Delivery', label: 'Fleet Truck' },
                  { id: 'Safety', label: 'Safety Kiosk' },
                ] as Array<{ id: CameraPresetKey; label: string }>
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPreset(p.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    activePreset === p.id
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Scene Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleMotion}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1"
                title={motionEnabled ? 'Pause crane & fleet animation' : 'Resume animation'}
              >
                {motionEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{motionEnabled ? 'Pause' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={toggleLighting}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1"
                title="Switch Daylight / Dusk studio lighting"
              >
                {lightingMode === 'dusk' ? (
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-sky-300" />
                )}
                <span className="hidden sm:inline">
                  {lightingMode === 'dusk' ? 'Daylight' : 'Dusk'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setDockCollapsed((c) => !c)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                title={dockCollapsed ? 'Expand inspector' : 'Collapse inspector'}
              >
                {dockCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {!dockCollapsed && (
            <div className="mt-2 pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-slate-300">
                {selectedSector ? (
                  <span>
                    <strong className="text-emerald-400">{selectedSector.label}</strong>
                    {' · '}
                    <span className="font-mono">{sectorJobs.length} active shifts</span>
                    {' · '}
                    <span className="font-mono text-white">Avg ₹{avgPay}/shift</span>
                  </span>
                ) : (
                  <span>
                    Overview: <strong className="text-white">{jobs.length} total shifts</strong> across Construction, Warehouse, Logistics, and Security hubs.
                  </span>
                )}
              </div>

              {selectedSector && (
                <button
                  type="button"
                  onClick={handleFilterSector}
                  className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center gap-1"
                >
                  <span>Filter {SECTOR_TO_CATEGORY[selectedSector.id]} Jobs</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
