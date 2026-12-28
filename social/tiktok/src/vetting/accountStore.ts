import { TIKTOK_ACCOUNTS, type TikTokAccount } from '../tiktokMentions.ts';
import type {
  AccountVerdict,
  RevueDePresseClient,
  VettedAccount,
} from '@revue-de-presse/social-shared/revueDePresseClient';

export type { AccountVerdict };

export function accountsFromVetted(
  vetted: readonly VettedAccount[],
): Record<string, TikTokAccount> {
  const accounts: Record<string, TikTokAccount> = {};
  for (const account of vetted) {
    accounts[account.publisherHandle] = {
      username: account.username,
      verified: true,
      evidence: account.evidenceUrl,
      ...(account.reason === undefined ? {} : { note: account.reason }),
      ...(account.lastPostedOn === undefined ? {} : { lastPostedOn: account.lastPostedOn }),
      ...(account.confirmedOn === undefined ? {} : { confirmedOn: account.confirmedOn }),
    };
  }
  return accounts;
}

// The committed map is the seed and the fallback: an API that cannot be
// reached must not silently drop every mention from a caption.
export async function loadAccounts(
  client: Pick<RevueDePresseClient, 'fetchVettedAccounts'> | undefined,
  onFallback?: (error: unknown) => void,
): Promise<Record<string, TikTokAccount>> {
  if (client === undefined) return TIKTOK_ACCOUNTS;

  try {
    return { ...TIKTOK_ACCOUNTS, ...accountsFromVetted(await client.fetchVettedAccounts()) };
  } catch (error) {
    onFallback?.(error);
    return TIKTOK_ACCOUNTS;
  }
}
