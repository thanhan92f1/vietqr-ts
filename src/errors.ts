/** Error codes thrown by {@link encode} when the options cannot form a valid payload. */
export type VietQRErrorCode =
  | 'INVALID_BIN'
  | 'INVALID_ACCOUNT'
  | 'INVALID_SERVICE'
  | 'INVALID_AMOUNT'
  | 'INVALID_INITIATION'
  | 'INVALID_MCC'
  | 'INVALID_TEXT'
  | 'FIELD_TOO_LONG'
  | 'ADDITIONAL_DATA_TOO_LONG';

/** Thrown by {@link encode} for invalid input. */
export class VietQRError extends Error {
  readonly code: VietQRErrorCode;
  /** The option that caused the error, e.g. `"amount"` or `"purpose"`. */
  readonly field: string;

  constructor(code: VietQRErrorCode, field: string, message: string) {
    super(message);
    this.name = 'VietQRError';
    this.code = code;
    this.field = field;
  }
}
