/**
 * Names on the game's public leaderboard. Players choose their own, and many are
 * children, so names are checked here where the check cannot be skipped.
 * A word list can never catch everything: remove a bad entry by deleting it from `gameScores`.
 */
const ANYWHERE = [
  'fuck', 'fuk', 'fck', 'shit', 'bitch', 'cunt', 'nigg', 'faggot', 'whore', 'slut', 'porn', 'penis', 'vagina', 'dildo', 'wank', 'bastard',
  'asshole', 'arsehole', 'motherf', 'rapist', 'hitler', 'nazi', 'retard', 'pedo', 'paedo', 'kkk', 'jizz', 'boobs', 'bollock', 'twat',
  'chutiya', 'madarchod', 'bhenchod', 'behenchod', 'bhosdi', 'gaandu', 'randi', 'puta', 'mierda', 'killyourself', 'kys',
];
// Short words that also sit inside innocent ones, such as "Cassie" or "Dickens".
const WHOLE = ['ass', 'arse', 'dick', 'cock', 'sex', 'sexy', 'rape', 'fag', 'tit', 'tits', 'cum', 'hoe', 'anal', 'anus', 'pussy', 'prick', 'piss', 'crap', 'damn', 'gandu', 'lund', 'chut', 'admin', 'moderator', 'teacher', 'educore'];
const LOOKALIKE: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g' };

const plain = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const undisguise = (text: string) => text.replace(/[01345789]/g, (d) => LOOKALIKE[d]);
const squeeze = (text: string) => text.replace(/(.)\1+/g, '$1');
const SQUEEZED = ANYWHERE.map(squeeze).filter((word) => word.length > 2);

/** Returns the tidied name, or the reason it cannot be used. */
export function checkPlayerName(raw: string): { name: string } | { problem: string } {
  const name = raw.normalize('NFKC').replace(/\s+/g, ' ').trim();
  const length = [...name].length;
  if (length < 2 || length > 18) return { problem: 'Use between 2 and 18 characters.' };
  if (!/^[\p{L}\p{M}\p{N} ._'-]+$/u.test(name) || !/\p{L}/u.test(name)) return { problem: 'Use letters, with numbers and spaces if you like.' };
  // Mixing alphabets is mostly a way to disguise words.
  if (/\p{Script=Latin}/u.test(name) && /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(name)) return { problem: 'Use one alphabet at a time.' };
  if ((name.match(/\p{N}/gu) ?? []).length > 5) return { problem: 'That looks like a phone number. Use fewer digits.' };

  const readings = [plain(name), undisguise(plain(name))];
  const rude = readings.some((text) => {
    const joined = text.replace(/[^\p{L}]/gu, '');
    const words = text.split(/[^\p{L}]+/u);
    return ANYWHERE.some((word) => joined.includes(word))
      || SQUEEZED.some((word) => squeeze(joined).includes(word) && word.length > 3)
      || words.some((word) => WHOLE.includes(word)) || WHOLE.includes(joined);
  });
  return rude ? { problem: 'That name can’t be used. Try another.' } : { name };
}
