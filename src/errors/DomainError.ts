export class DomainError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, status = 400) {
    super(code);
    this.code = code;
    this.status = status;

    // Important pour instanceof
    Object.setPrototypeOf(this, DomainError.prototype);
  }
}
