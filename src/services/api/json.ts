/**
 * Boundary JSON decoder.
 *
 * The backend is the sole producer of every response body we parse, and each
 * call site supplies the concrete envelope type for its endpoint. Parsing is
 * therefore asserted, not re-validated field-by-field at runtime.
 */
export function parseJsonBody<T>(body: string): T {
  // SAFETY: callers pass the concrete envelope contract for their endpoint and
  // the Otaku backend is the sole producer of these JSON bodies.
  return JSON.parse(body) as T;
}

/** A decoder for endpoints whose response body is ignored. */
export function ignoreResponse(): void {
  // Intentionally empty: the endpoint returns no meaningful body.
}
