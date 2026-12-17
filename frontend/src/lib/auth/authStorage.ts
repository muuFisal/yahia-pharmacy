/**
 * In-memory holder for the admin access token.
 *
 * The token is deliberately never persisted (no localStorage / sessionStorage):
 * a page reload drops it and the admin signs in again until the backend issues
 * an httpOnly refresh cookie (Phase 2).
 */
let accessToken: string | null = null;

export const authStorage = {
  getAccessToken(): string | null {
    return accessToken;
  },
  setAccessToken(token: string | null): void {
    accessToken = token;
  },
  clear(): void {
    accessToken = null;
  },
};
