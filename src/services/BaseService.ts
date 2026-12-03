/**
 * @file BaseService.ts
 * @description Abstract foundation class for all domain services (Abstraction & Inheritance).
 * Provides shared logging and collision-resistant ID generation for subclasses.
 */

/** Contract that every service module must satisfy. */
export interface IService {
  /** Human-readable service name used in diagnostic logs. */
  readonly name: string;
}

/**
 * Abstract base class extended by concrete services (e.g., JobService, SecurityService).
 * Cannot be instantiated directly, enforcing a consistent architecture across modules.
 */
export abstract class BaseService implements IService {
  public readonly name: string;

  constructor(name: string) {
    this.name = name;
  }

  /**
   * Prints a standardized, service-prefixed message to the console for debugging.
   */
  protected log(message: string): void {
    console.info(`[${this.name}] ${message}`);
  }

  /**
   * Generates a unique, URL-safe identifier matching Firestore ID rules (`^[a-zA-Z0-9_-]+$`).
   * Combines a domain prefix, current timestamp, and random base-36 entropy.
   */
  protected generateId(prefix: string): string {
    const entropy = Math.random().toString(36).slice(2, 7);
    return `${prefix}-${Date.now()}-${entropy}`;
  }
}
