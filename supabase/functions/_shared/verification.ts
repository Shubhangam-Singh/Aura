// How a selfie gets checked. A vendor can replace the human reviewer later by implementing this.
import { rpc } from './http.ts';

export interface VerificationProvider {
  submit(input: { userId: string; requestId: string | null; selfiePath: string }): Promise<{ ok: boolean }>;
}

/** For the pilot a moderator compares the selfie with the profile photos in the admin panel. */
export const humanReview: VerificationProvider = {
  submit: ({ userId, requestId, selfiePath }) =>
    rpc('service_submit_selfie', { p_user: userId, p_request: requestId, p_path: selfiePath }),
};
