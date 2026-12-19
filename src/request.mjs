export class RequestError extends Error {
  constructor(status,message) {
    super(message)
    this.status=status
  }
}
export function requireThat(ok,status=422,message='Angaben prüfen') {
  if (!ok) throw new RequestError(status,message)
}
export function fields(value,names,extra=[]) {
  requireThat(value && typeof value==='object' && !Array.isArray(value) &&
    names.every(k=>Object.hasOwn(value,k)) && Object.keys(value).every(k=>names.includes(k)||extra.includes(k)))
}
