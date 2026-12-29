import type { MentionedAccount } from '../mentionedAccount.ts';
import type {
  AccountVerdict,
  RevueDePresseClient,
  VettedAccount,
} from '@revue-de-presse/social-shared/revueDePresseClient';

export type { AccountVerdict };

export function accountsFromVetted(
  vetted: readonly VettedAccount[],
): Record<string, MentionedAccount> {
  const accounts: Record<string, MentionedAccount> = {};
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
// reached must not silently drop every mention from a caption. The caller
// supplies it, so this knows how to vet accounts without knowing whose.
export async function loadAccounts(
  client: Pick<RevueDePresseClient, 'fetchVettedAccounts'> | undefined,
  committed: Record<string, MentionedAccount>,
  onFallback?: (error: unknown) => void,
): Promise<Record<string, MentionedAccount>> {
  if (client === undefined) return committed;

  try {
    return { ...committed, ...accountsFromVetted(await client.fetchVettedAccounts()) };
  } catch (error) {
    onFallback?.(error);
    return committed;
  }
}
