import { describe, it, expect } from 'vitest';
import {
  extractWakeWordCommand,
  matchFormControlCommand,
  matchInstantCommand,
  matchSmartFallback,
  matchSpokenConfirmation,
} from '../src/services/VoiceCommands';
import {
  buildFormReadback,
  createFormSession,
  getCurrentStep,
  parseFieldAnswer,
} from '../src/services/voice/VoiceFormSession';
import { MIC_MODE_OPTIONS, SPEECH_LOCALE_MAP } from '../src/services/voice/VoiceSettings';
import { evaluateVoicePermission } from '../src/services/voice/VoicePermissionGuard';

describe('Universal Assistant Engine & App-Wide Guardrails', () => {
  it('supports all 10 Indian/English voice languages including Malayalam and mixed regional speech', () => {
    expect(MIC_MODE_OPTIONS).toHaveLength(11); // auto + 10 languages
    expect(MIC_MODE_OPTIONS[0].short).toBe('All 10');
    expect(SPEECH_LOCALE_MAP.ml).toBe('ml-IN');

    const mlSwitch = matchInstantCommand('മലയാളം');
    expect(mlSwitch?.action).toBe('set_language');
    expect(mlSwitch?.params.code).toBe('ml');

    const mlPortal = matchInstantCommand('തൊഴിലുടമ');
    expect(mlPortal?.action).toBe('switch_portal');
    expect(mlPortal?.params.mode).toBe('employer');

    const mlNotif = matchInstantCommand('നോട്ടിഫിക്കേഷൻ');
    expect(mlNotif?.action).toBe('open_notifications');

    const hiShifts = matchInstantCommand('मेरी शिफ्ट दिखाओ');
    expect(hiShifts?.action).toBe('open_shifts');

    // Mixed Kanglish + wake word
    const wake = extractWakeWordCommand('Hey WorkLink, Bengaluru alli construction jobs show maadu');
    expect(wake.hasWakeWord).toBe(true);
    expect(wake.commandText).toBe('Bengaluru alli construction jobs show maadu');

    const kanglish = matchSmartFallback('Hey WorkLink, Bengaluru alli construction jobs show maadu');
    expect(kanglish?.actions?.map((a) => a.action)).toEqual(
      expect.arrayContaining(['set_city', 'set_category'])
    );
    expect(kanglish?.actions?.find((a) => a.action === 'set_city')?.params.city).toBe('Bengaluru');
    expect(kanglish?.actions?.find((a) => a.action === 'set_category')?.params.category).toBe(
      'Construction'
    );
  });

  it('recognizes all WorkLink controls including forms, reading, comparing, applicants, and performance', () => {
    expect(matchInstantCommand('open notifications')?.action).toBe('open_notifications');
    expect(matchInstantCommand('mark all notifications read')?.action).toBe('mark_notifications_read');
    expect(matchInstantCommand('admin panel')?.action).toBe('open_admin');
    expect(matchInstantCommand('open reviews')?.action).toBe('open_reviews');
    expect(matchInstantCommand('open 3d worksite')?.action).toBe('open_3d_explorer');
    expect(matchInstantCommand('open ai hub')?.action).toBe('open_ai_hub');
    expect(matchInstantCommand('close modal')?.action).toBe('close_modals');
    expect(matchInstantCommand('edit latest job')?.action).toBe('edit_job');
    expect(matchInstantCommand('close job')?.action).toBe('toggle_job_status');
    expect(matchInstantCommand('delete job')?.action).toBe('delete_job');
    expect(matchInstantCommand('approve applicant')?.action).toBe('approve_applicant');
    expect(matchInstantCommand('reject applicant Ramesh')?.action).toBe('reject_applicant');
    expect(matchInstantCommand('complete shift')?.action).toBe('complete_shift');
    expect(matchInstantCommand('cancel my application')?.action).toBe('cancel_application');
    expect(matchInstantCommand('pin shift offline')?.action).toBe('pin_shift_offline');
    expect(matchInstantCommand('sync offline')?.action).toBe('sync_offline');
    expect(matchInstantCommand('within 10 km')?.action).toBe('set_radius');
    expect(matchInstantCommand('switch city to Pune')?.params.city).toBe('Pune');
    expect(matchInstantCommand('Only Bengaluru')?.action).toBe('set_city');
    expect(matchInstantCommand('Only Bengaluru')?.params.city).toBe('Bengaluru');
    expect(matchInstantCommand('minimum wage 750')?.params.minWage).toBe(750);
    expect(matchInstantCommand('rating above 4.5')?.params.minRating).toBe(4.5);
    expect(matchInstantCommand('sort by closest')?.params.sort).toBe('distance');

    // New agentic commands
    expect(matchInstantCommand('Create a new construction job')?.action).toBe('post_job');
    expect(matchInstantCommand('Create a new construction job')?.params.fields?.category).toBe(
      'Construction'
    );
    const fiveWarehouse = matchInstantCommand('Post a job for five warehouse workers');
    expect(fiveWarehouse?.action).toBe('post_job');
    expect(fiveWarehouse?.params.fields?.category).toBe('Warehouse');
    expect(fiveWarehouse?.params.fields?.spotsTotal).toBe(5);

    expect(matchInstantCommand('Open my applications and tell me their status')?.action).toBe(
      'read_applications'
    );
    expect(matchInstantCommand('Read the first job')?.action).toBe('read_job');
    expect(matchInstantCommand('Compare available jobs')?.action).toBe('compare_jobs');
    expect(matchInstantCommand('Show me the workers who applied today')?.action).toBe(
      'search_applicants'
    );
    expect(matchInstantCommand('Show employer performance analytics')?.action).toBe(
      'view_performance'
    );
    expect(matchInstantCommand('Tell me what I need to do next')?.action).toBe('help_next');
    expect(matchInstantCommand('Update my profile location')?.action).toBe('start_form');
    expect(matchInstantCommand('Check verification status')?.action).toBe(
      'check_verification_status'
    );
    expect(matchInstantCommand('Apply for the first construction job')?.action).toBe('apply');
    expect(matchInstantCommand('Apply for the first construction job')?.params.index).toBe(0);

    const fallback = matchSmartFallback('need night work near whitefield');
    expect(fallback?.action).toBe('search');
    expect(fallback?.params.query).toBe('Whitefield');
  });

  it('handles voice form controls, spoken confirmation, and proof-image readback rules', () => {
    expect(matchSpokenConfirmation('yes confirm')).toBe('confirm');
    expect(matchSpokenConfirmation('ಹೌದು')).toBe('confirm');
    expect(matchSpokenConfirmation('हाँ')).toBe('confirm');
    expect(matchSpokenConfirmation('no cancel')).toBe('cancel');
    expect(matchSpokenConfirmation('ಬೇಡ')).toBe('cancel');

    const salaryEdit = matchFormControlCommand('Change the salary to 900 rupees');
    expect(salaryEdit?.action).toBe('set_form_field');
    expect(salaryEdit?.params.field).toBe('payRateInr');
    expect(salaryEdit?.params.valueNum).toBe(900);

    expect(matchFormControlCommand('Change the location to Bengaluru')?.params.field).toBe('city');
    expect(matchFormControlCommand('Go back to the previous field')?.action).toBe('prev_form_field');
    expect(matchFormControlCommand('Repeat the question')?.action).toBe('repeat_question');
    expect(matchFormControlCommand('Clear this field')?.action).toBe('clear_form_field');
    expect(matchFormControlCommand('Submit the form')?.action).toBe('submit_form');

    const session = createFormSession('post_job', { category: 'Construction' }, 'title');
    expect(getCurrentStep(session)?.key).toBe('title');
    const titleStep = getCurrentStep(session)!;
    expect(parseFieldAnswer(titleStep, 'Hi', 'post_job').ok).toBe(false);
    expect(parseFieldAnswer(titleStep, 'Construction helper', 'post_job')).toEqual({
      ok: true,
      value: 'Construction helper',
    });

    const missingProofReadback = buildFormReadback(
      'proof_review',
      { rating: 5, comment: 'Great shift safety' },
      { proofImagesCount: 0 }
    );
    expect(missingProofReadback).toMatch(/cannot be submitted yet/i);
  });

  it('understands compound multi-action requests and arbitrary casual/random sentences', () => {
    const compound = matchSmartFallback(
      'Please turn on dark mode and show warehouse jobs in Bengaluru paying above 800 rupees'
    );
    expect(compound?.actions).toBeDefined();
    expect(compound?.actions?.map((s) => s.action)).toEqual(
      expect.arrayContaining(['toggle_theme', 'set_city', 'set_category', 'set_min_wage'])
    );
    expect(compound?.actions?.find((s) => s.action === 'set_city')?.params.city).toBe('Bengaluru');
    expect(compound?.actions?.find((s) => aCategory(s))?.params.category).toBe('Warehouse');
    expect(compound?.actions?.find((s) => s.action === 'set_min_wage')?.params.minWage).toBe(800);

    const greeting = matchSmartFallback('Hello assistant, what can you do for me today?');
    expect(greeting?.action).toBe('chat_reply');
    expect(greeting?.message.length).toBeGreaterThan(10);

    const randomSentence = matchSmartFallback('The sky looks clear and I had coffee this morning');
    expect(randomSentence?.action).toBe('chat_reply');
    expect(randomSentence?.message).toBeTruthy();
  });

  it('enforces admin RBAC and confirmation prompts for sensitive single or compound voice commands', () => {
    const adminCmd = matchInstantCommand('open admin')!;
    expect(
      evaluateVoicePermission(adminCmd, {
        isAuthenticated: true,
        portalMode: 'worker',
        isAdmin: false,
        ownsEditableJobs: false,
      }).allowed
    ).toBe(false);

    expect(
      evaluateVoicePermission(adminCmd, {
        isAuthenticated: true,
        portalMode: 'worker',
        isAdmin: true,
        ownsEditableJobs: false,
      }).allowed
    ).toBe(true);

    const deleteCmd = matchInstantCommand('delete job')!;
    const noJobsDecision = evaluateVoicePermission(deleteCmd, {
      isAuthenticated: true,
      portalMode: 'employer',
      isAdmin: false,
      ownsEditableJobs: false,
    });
    expect(noJobsDecision.allowed).toBe(false);

    const ownerDeleteDecision = evaluateVoicePermission(deleteCmd, {
      isAuthenticated: true,
      portalMode: 'employer',
      isAdmin: false,
      ownsEditableJobs: true,
    });
    expect(ownerDeleteDecision.allowed).toBe(true);
    expect(ownerDeleteDecision.requiresConfirmation).toBe(true);

    const rejectDecision = evaluateVoicePermission(matchInstantCommand('reject applicant')!, {
      isAuthenticated: true,
      portalMode: 'employer',
      isAdmin: false,
      ownsEditableJobs: true,
    });
    expect(rejectDecision.requiresConfirmation).toBe(true);

    const cancelDecision = evaluateVoicePermission(matchInstantCommand('cancel application')!, {
      isAuthenticated: true,
      portalMode: 'worker',
      isAdmin: false,
      ownsEditableJobs: false,
    });
    expect(cancelDecision.requiresConfirmation).toBe(true);

    const logoutCmd = matchInstantCommand('logout')!;
    const logoutDecision = evaluateVoicePermission(logoutCmd, {
      isAuthenticated: true,
      portalMode: 'worker',
      isAdmin: false,
      ownsEditableJobs: false,
    });
    expect(logoutDecision.requiresConfirmation).toBe(true);
  });
});

function aCategory(step: { action: string }): boolean {
  return step.action === 'set_category';
}
