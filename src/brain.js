// A real parrot doesn't chat — it copies what it hears.
const RUDE = /\b(stupid|idiot|dumb|shut ?up|hate you|fuck|shit|damn|crap|bitch|ass|butt ?head|poop ?head|kill)\b/i;
const pick = a => a[Math.floor(Math.random() * a.length)];

export function tidy(raw) {
  return raw.trim().replace(/\s+/g, ' ').replace(/[.!?,;:]+$/, '').slice(0, 80);
}

// returns { text } with the copied phrase, or { rude: true }
export function mimic(raw) {
  const t = tidy(raw);
  if (!t) return null;
  if (RUDE.test(t)) return { rude: true };
  const x = t.charAt(0).toUpperCase() + t.slice(1);
  const short = t.split(' ').length <= 4;
  const forms = short
    ? [`${x}!`, `${x}! ${x}!`, `${x}... ${x}!`, `Squawk! ${x}!`, `${x}! Squawk!`]
    : [`${x}!`, `Squawk! ${x}!`, `${x}! Squawk squawk!`];
  return { text: pick(forms) };
}

// Parrot noises and emoji moods (shown in the bubble, not spoken like a person)
export const NOISE = {
  happy: ['Squawk! 💛', 'Chirp chirp! 🎶', 'Tweet tweet! ✨', 'Rrrk! 💛', '🎵 Fweet-fweeoo! 🎵', 'SQUAWK! 🎉'],
  yum: ['😋 Nom nom nom!', '🥭 Crunch crunch!', '😋 Chirp! 💛', 'Nom nom! Squawk!'],
  fav: ['🥭💖 SQUAWK!', '🥭😍 Nom nom nom!'],
  full: ['🙅 Rrrk!', '😵 Squawk!', '🙅‍♂️ Hmph!'],
  tickle: ['😂 Squawk squawk!', '🤭 Chirrrp!', '😆 Rrrk rrrk!'],
  pet: ['🥰 Chirrr...', '😌 Coo...', '💛 Purrrk!'],
  sleep: ['😴 Yawn...', '💤 Zzz...'],
  wake: ['🌞 SQUAWK!', '🌅 Chirp chirp!', '🥱 Rrrk?'],
  clean: ['✨ Squawk! ✨', '🫧 Chirp chirp!', '✨ Fweet! ✨'],
  bath: ['🫧 Squawk!', '🛁 Chirp?'],
  wow: ['😮 Squawk?!', '✨ Ooo! Chirp!', '👀 Rrrk?'],
  rude: ['🙈 SQUAWK!!', '😤 Rrrrk!'],
  bye: ['👋 Squawk!', '👋 Chirp chirp!'],
  hungry: '🥭❓ Squawk!', bored: '🎾❓ Squawk!', sleepy: '😴 Yaaawn...', dirty: '🫧❓ Squawk!',
};
export const noise = k => pick(NOISE[k]);
