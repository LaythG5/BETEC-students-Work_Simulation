/**
 * Safe application error classes that communicate access or validation failures
 * without exposing sensitive internal implementation details.
 */

/**
 * Raised when an unauthenticated user attempts a protected operation.
 */
export class AuthenticationError extends Error {
  public readonly code = 'UNAUTHENTICATED';

  constructor(message = 'Authentication is required to perform this action.') {
    super(message);
    this.name = 'AuthenticationError';
  }
}

/**
 * Raised when an authenticated user lacks permission for a requested resource or action.
 */
export class AuthorizationError extends Error {
  public readonly code = 'FORBIDDEN';

  constructor(message = 'You do not have permission to access this resource.') {
    super(message);
    this.name = 'AuthorizationError';
  }
}

/**
 * Raised when input or persisted data fails schema validation.
 */
export class DomainValidationError extends Error {
  public readonly code = 'VALIDATION_ERROR';

  constructor(message = 'Provided data did not meet validation requirements.') {
    super(message);
    this.name = 'DomainValidationError';
  }
}
