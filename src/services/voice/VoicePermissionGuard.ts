/**
 * @file VoicePermissionGuard.ts
 * @description Role-based permission validation and interactive confirmation guard
 * for single and compound assistant commands across the entire WorkLink application.
 */

import type { PortalMode } from '../../types';
import type { AppVoiceAction, VoiceCommandPayload } from '../VoiceCommands';

export interface VoiceGuardContext {
  isAuthenticated: boolean;
  portalMode: PortalMode;
  isAdmin: boolean;
  ownsEditableJobs: boolean;
  hasEmployerApps?: boolean;
}

export interface VoiceGuardDecision {
  allowed: boolean;
  requiresConfirmation: boolean;
  confirmationPrompt?: string;
  denialReason?: string;
}

function evaluateSingleAction(
  action: AppVoiceAction,
  command: VoiceCommandPayload,
  ctx: VoiceGuardContext
): VoiceGuardDecision {
  switch (action) {
    case 'open_admin':
      if (!ctx.isAdmin) {
        return {
          allowed: false,
          requiresConfirmation: false,
          denialReason: 'Admin Verification Center is restricted to authorized WorkLink administrators.',
        };
      }
      return { allowed: true, requiresConfirmation: false };

    case 'edit_job':
    case 'toggle_job_status':
      if (!ctx.ownsEditableJobs && !ctx.isAdmin) {
        return {
          allowed: false,
          requiresConfirmation: false,
          denialReason: 'You do not have any posted jobs available to update.',
        };
      }
      return { allowed: true, requiresConfirmation: false };

    case 'delete_job':
      if (!ctx.ownsEditableJobs && !ctx.isAdmin) {
        return {
          allowed: false,
          requiresConfirmation: false,
          denialReason: 'You do not have any posted jobs available to delete.',
        };
      }
      return {
        allowed: true,
        requiresConfirmation: true,
        confirmationPrompt:
          'Delete your latest posted shift? Say confirm or tap Confirm to permanently remove it.',
      };

    case 'approve_applicant':
      return {
        allowed: true,
        requiresConfirmation: true,
        confirmationPrompt: command.params.query
          ? `Approve pending applicant matching "${command.params.query}"? Say confirm to proceed.`
          : 'Approve the next pending worker application? Say confirm to proceed.',
      };

    case 'reject_applicant':
      return {
        allowed: true,
        requiresConfirmation: true,
        confirmationPrompt: command.params.query
          ? `Reject application matching "${command.params.query}"? Say confirm to proceed.`
          : 'Reject the matching pending or approved worker application? Say confirm to proceed.',
      };

    case 'complete_shift':
      return {
        allowed: true,
        requiresConfirmation: true,
        confirmationPrompt: command.params.query
          ? `Mark shift complete and release demo payout for "${command.params.query}"?`
          : 'Mark the active checked-in shift complete and release demo payout? Say confirm to proceed.',
      };

    case 'apply':
      return {
        allowed: true,
        requiresConfirmation: true,
        confirmationPrompt: command.params.query
          ? `Confirm applying for "${command.params.query}"? Say confirm or tap Confirm.`
          : 'Confirm applying for this shift? Say confirm or tap Confirm.',
      };

    case 'logout':
      return {
        allowed: true,
        requiresConfirmation: true,
        confirmationPrompt: 'Sign out of WorkLink now? Say confirm or tap Confirm.',
      };

    case 'cancel_application':
      return {
        allowed: true,
        requiresConfirmation: true,
        confirmationPrompt:
          'Cancel your pending or approved shift application? Say confirm or tap Confirm.',
      };

    default:
      return { allowed: true, requiresConfirmation: false };
  }
}

export function evaluateVoicePermission(
  command: VoiceCommandPayload,
  ctx: VoiceGuardContext
): VoiceGuardDecision {
  if (!ctx.isAuthenticated) {
    return {
      allowed: false,
      requiresConfirmation: false,
      denialReason: 'Please sign in first before executing voice commands.',
    };
  }

  const steps =
    command.actions && command.actions.length > 0
      ? command.actions.map((s) => s.action)
      : [command.action];

  for (const stepAction of steps) {
    const decision = evaluateSingleAction(stepAction, command, ctx);
    if (!decision.allowed) return decision;
  }

  for (const stepAction of steps) {
    const decision = evaluateSingleAction(stepAction, command, ctx);
    if (decision.requiresConfirmation) return decision;
  }

  return { allowed: true, requiresConfirmation: false };
}
