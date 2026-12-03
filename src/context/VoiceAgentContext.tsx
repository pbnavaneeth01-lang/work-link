/**
 * @file VoiceAgentContext.tsx
 * @description Application-wide voice control bridge connecting VoiceAssistant with
 * active forms (PostJobModal, EditProfileModal, ProofReviewModal), ApplicantManagerModal,
 * WorkerShiftsTracker, WorkerDashboard, and EmployerDashboard without prop drilling.
 */

import React, { createContext, useContext, useState, useRef, useCallback } from 'react';
import type { VoiceFormType } from '../services/VoiceCommands';
import {
  createFormSession,
  getCurrentStep,
  getFormSteps,
  type VoiceFormSessionState,
} from '../services/voice/VoiceFormSession';

export type ActiveModalName =
  | 'post_job'
  | 'edit_profile'
  | 'applicants'
  | 'shifts'
  | 'notifications'
  | 'admin'
  | '3d_explorer'
  | 'ai_hub'
  | 'auth'
  | 'proof_review'
  | null;

export interface FormModalBridge {
  applyFields: (fields: Record<string, unknown>) => void;
  submitForm: () => Promise<boolean> | boolean;
  getSnapshot: () => Record<string, unknown>;
  openProofPicker?: () => void;
  openVerificationDialog?: () => void;
}

interface VoiceAgentContextValue {
  openModal: ActiveModalName;
  setOpenModal: (modal: ActiveModalName) => void;
  formSession: VoiceFormSessionState | null;
  activeFormField: string | null;
  startFormSession: (
    formType: VoiceFormType,
    prefilled?: Record<string, unknown>,
    initialField?: string
  ) => VoiceFormSessionState;
  patchFormSessionFields: (fields: Record<string, unknown>) => VoiceFormSessionState | null;
  advanceFormStep: (explicitNextIndex?: number) => VoiceFormSessionState | null;
  prevFormStep: () => VoiceFormSessionState | null;
  clearCurrentFormField: (explicitField?: string) => VoiceFormSessionState | null;
  setAwaitingSubmitConfirm: (waiting: boolean) => void;
  endFormSession: () => void;
  registerFormBridge: (formType: VoiceFormType, bridge: FormModalBridge | null) => void;
  getFormBridge: (formType: VoiceFormType) => FormModalBridge | null;
  applicantSearchQuery: string;
  setApplicantSearchQuery: (q: string) => void;
  shiftsActiveTab: 'shifts' | 'cached';
  setShiftsActiveTab: (tab: 'shifts' | 'cached') => void;
  selectedJobId: string | null;
  setSelectedJobId: (id: string | null) => void;
  performanceFocusNonce: number;
  triggerFocusPerformance: () => void;
}

const VoiceAgentContext = createContext<VoiceAgentContextValue | null>(null);

export const VoiceAgentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [openModal, setOpenModal] = useState<ActiveModalName>(null);
  const [formSession, setFormSession] = useState<VoiceFormSessionState | null>(null);
  const [applicantSearchQuery, setApplicantSearchQuery] = useState('');
  const [shiftsActiveTab, setShiftsActiveTab] = useState<'shifts' | 'cached'>('shifts');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [performanceFocusNonce, setPerformanceFocusNonce] = useState(0);

  const formSessionRef = useRef<VoiceFormSessionState | null>(null);
  const bridgesRef = useRef<Partial<Record<VoiceFormType, FormModalBridge>>>({});

  const updateSession = useCallback((next: VoiceFormSessionState | null) => {
    formSessionRef.current = next;
    setFormSession(next);
    return next;
  }, []);

  const registerFormBridge = useCallback(
    (formType: VoiceFormType, bridge: FormModalBridge | null) => {
      if (bridge) {
        bridgesRef.current[formType] = bridge;
        const active = formSessionRef.current;
        if (active && active.formType === formType && Object.keys(active.draft).length > 0) {
          bridge.applyFields(active.draft);
        }
      } else {
        delete bridgesRef.current[formType];
      }
    },
    []
  );

  const getFormBridge = useCallback((formType: VoiceFormType): FormModalBridge | null => {
    return bridgesRef.current[formType] ?? null;
  }, []);

  const startFormSession = useCallback(
    (
      formType: VoiceFormType,
      prefilled: Record<string, unknown> = {},
      initialField?: string
    ): VoiceFormSessionState => {
      const existingSnap = bridgesRef.current[formType]?.getSnapshot() || {};
      const mergedPrefill = { ...existingSnap, ...prefilled };
      const session = createFormSession(formType, mergedPrefill, initialField);
      if (Object.keys(prefilled).length > 0) {
        bridgesRef.current[formType]?.applyFields(prefilled);
      }
      return updateSession(session)!;
    },
    [updateSession]
  );

  const patchFormSessionFields = useCallback(
    (fields: Record<string, unknown>): VoiceFormSessionState | null => {
      const current = formSessionRef.current;
      if (!current) return null;
      const mergedDraft = { ...current.draft, ...fields };
      bridgesRef.current[current.formType]?.applyFields(fields);
      return updateSession({
        ...current,
        draft: mergedDraft,
      });
    },
    [updateSession]
  );

  const advanceFormStep = useCallback(
    (explicitNextIndex?: number): VoiceFormSessionState | null => {
      const current = formSessionRef.current;
      if (!current) return null;
      const steps = getFormSteps(current.formType);
      const nextIdx =
        explicitNextIndex !== undefined
          ? Math.max(0, Math.min(steps.length - 1, explicitNextIndex))
          : Math.min(steps.length - 1, current.stepIndex + 1);
      const nextStep = steps[nextIdx];
      return updateSession({
        ...current,
        stepIndex: nextIdx,
        awaitingSubmitConfirm: nextStep?.type === 'confirm',
      });
    },
    [updateSession]
  );

  const prevFormStep = useCallback((): VoiceFormSessionState | null => {
    const current = formSessionRef.current;
    if (!current) return null;
    const prevIdx = Math.max(0, current.stepIndex - 1);
    return updateSession({
      ...current,
      stepIndex: prevIdx,
      awaitingSubmitConfirm: false,
    });
  }, [updateSession]);

  const clearCurrentFormField = useCallback(
    (explicitField?: string): VoiceFormSessionState | null => {
      const current = formSessionRef.current;
      if (!current) return null;
      const step = getCurrentStep(current);
      const fieldKey = explicitField || step?.key;
      if (!fieldKey || fieldKey === 'confirm') return current;

      const clearedValue =
        fieldKey === 'skills'
          ? []
          : fieldKey === 'payRateInr'
            ? 850
            : fieldKey === 'spotsTotal'
              ? 1
              : fieldKey === 'rating'
                ? 5
                : '';
      const nextDraft = { ...current.draft, [fieldKey]: clearedValue };
      bridgesRef.current[current.formType]?.applyFields({ [fieldKey]: clearedValue });
      return updateSession({
        ...current,
        draft: nextDraft,
        awaitingSubmitConfirm: false,
      });
    },
    [updateSession]
  );

  const setAwaitingSubmitConfirm = useCallback(
    (waiting: boolean) => {
      const current = formSessionRef.current;
      if (!current) return;
      updateSession({ ...current, awaitingSubmitConfirm: waiting });
    },
    [updateSession]
  );

  const endFormSession = useCallback(() => {
    updateSession(null);
  }, [updateSession]);

  const triggerFocusPerformance = useCallback(() => {
    setPerformanceFocusNonce((n) => n + 1);
  }, []);

  const activeFormField = formSession ? getCurrentStep(formSession)?.key ?? null : null;

  return (
    <VoiceAgentContext.Provider
      value={{
        openModal,
        setOpenModal,
        formSession,
        activeFormField,
        startFormSession,
        patchFormSessionFields,
        advanceFormStep,
        prevFormStep,
        clearCurrentFormField,
        setAwaitingSubmitConfirm,
        endFormSession,
        registerFormBridge,
        getFormBridge,
        applicantSearchQuery,
        setApplicantSearchQuery,
        shiftsActiveTab,
        setShiftsActiveTab,
        selectedJobId,
        setSelectedJobId,
        performanceFocusNonce,
        triggerFocusPerformance,
      }}
    >
      {children}
    </VoiceAgentContext.Provider>
  );
};

/** Safe hook returning VoiceAgentContext or null when rendered standalone inside unit tests. */
export function useOptionalVoiceAgent(): VoiceAgentContextValue | null {
  return useContext(VoiceAgentContext);
}
