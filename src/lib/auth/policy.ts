export function isOwnerEmail(email: string, emailVerified: boolean, ownerEmail: string) {
  return emailVerified && email.trim().toLowerCase() === ownerEmail.trim().toLowerCase();
}

export function isOwnerAccount(provider: string, subject: string, pinnedSubject?: string) {
  return provider === "google" && subject.length > 0 && (!pinnedSubject || subject === pinnedSubject);
}
