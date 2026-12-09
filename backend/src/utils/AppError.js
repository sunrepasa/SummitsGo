export class AppError extends Error {
  // details = isian tambahan yang ikut dikirim di body error, misalnya { reason, note } untuk ACCOUNT_DISABLED
  constructor(message, code, status = 400, details = undefined) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.status = status
    this.details = details
  }
}
