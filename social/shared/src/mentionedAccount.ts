/**
 * An account a caption may name, and what is known about it. Platform-neutral:
 * the vetting records the same facts whichever platform the account is on.
 * Distinct from the API's VettedAccount, which is how a judged account is
 * carried over the wire.
 */
export type MentionedAccount = {
  username: string | null;
  verified: boolean;
  note?: string;
  evidence?: string;
  lastPostedOn?: string;
  // The day the account was last seen to resolve. Stands in for lastPostedOn
  // where activity cannot be measured; both are recency, not popularity.
  confirmedOn?: string;
};
