const ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function randomTeamCode(len = 6): string {
  let s = "";
  const cryptoObj = globalThis.crypto;
  for (let i = 0; i < len; i++) {
    const n = cryptoObj
      ? cryptoObj.getRandomValues(new Uint8Array(1))[0]! % ALPH.length
      : Math.floor(Math.random() * ALPH.length);
    s += ALPH[n]!;
  }
  return s;
}
