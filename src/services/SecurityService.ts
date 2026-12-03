/**
 * @file SecurityService.ts
 * @description Centralized role-based access control (RBAC) and input sanitization guard.
 * Demonstrates Encapsulation by keeping the active session private behind controlled methods.
 */

import { BaseService } from './BaseService';
import type { PortalMode, UserAccount } from '../types';

export class SecurityService extends BaseService {
  /** Private session state; external callers must use getters/setters. */
  private _currentUser: UserAccount | null = null;

  constructor() {
    super('SecurityService');
  }

  /** Returns the currently authenticated user, or null if signed out. */
  public get currentUser(): UserAccount | null {
    return this._currentUser;
  }

  /** Updates the active session user and logs the transition. */
  public setCurrentUser(user: UserAccount | null): void {
    this._currentUser = user;
    this.log(user ? `Session active for ${user.name} (${user.role})` : 'Session cleared');
  }

  /**
   * Verifies whether the current user holds the role required for an operation.
   * Prevents unauthorized actions (e.g., a worker posting a job) even if UI checks are bypassed.
   */
  public canPerformAction(requiredRole: PortalMode): boolean {
    return this._currentUser?.role === requiredRole;
  }

  /**
   * Strips leading/trailing whitespace and angle brackets from user text
   * to mitigate basic HTML/script injection before storing or rendering.
   */
  public sanitizeInput(input: string): string {
    return input.trim().replace(/[<>]/g, '');
  }

  /** Checks whether the active user has completed Aadhaar identity verification. */
  public isVerified(): boolean {
    return this._currentUser?.aadhaarVerified ?? false;
  }
}

/** Shared singleton instance used across application services and React context. */
export const securityGuard = new SecurityService();
