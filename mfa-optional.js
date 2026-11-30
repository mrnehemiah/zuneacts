// ZUNE Acts: MFA/2FA has been disabled across ZUNE by product decision.
// Keep these compatibility exports so older imports cannot interrupt password sign-in.
export async function verifyOptionalMfa() {
  return { enabled: false, required: false };
}

export async function mountOptionalMfa(container) {
  if (!container) return;
  container.textContent = "2FA imeondolewa. Ingia kwa email na password pekee.";
}
