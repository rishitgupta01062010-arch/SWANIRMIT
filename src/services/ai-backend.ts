/** Future integration boundary: keep all credentials and medical-review policy on a secure backend. */
export type FutureAiWellnessRequest = { symptoms: string[]; context: { duration: string; severity: string; allergies: string; conditions: string }; ingredients: string[] };
export const AI_BACKEND_STATUS = 'Not connected — local demo rules are active.';
export async function requestSecureAiWellnessAdvice(_request: FutureAiWellnessRequest): Promise<never> { throw new Error('No AI backend is configured. Send requests through an authenticated server endpoint.'); }
