// Lesson content is paraphrased from L's Voice Training Guide (https://rentry.co/Lsguide),
// with pointers to the Selene Archive (https://selenearchive.github.io/).
// The guide suggests about a month per level and moving on before mastering a section;
// nothing here is locked or required.

export type DrillKind = "whisperSiren" | "pitchHold" | "resonanceHold" | "intonation";

export interface Lesson {
  id: number;
  level: 1 | 2 | 3 | 4;
  title: string;
  difficulty: "easy" | "medium" | "hard";
  summary: string;
  links: { label: string; url: string }[];
  routine: string;
  drill?: DrillKind;
  safety?: string;
}

// F3-F4 in Hz
export const PITCH_BAND_HZ: [number, number] = [174.6, 349.2];

const GUIDE = { label: "L's Voice Training Guide", url: "https://rentry.co/Lsguide" };
const SELENE = { label: "Selene Archive", url: "https://selenearchive.github.io/" };
const SELENE_GUIDE = { label: "Selene Archive guide", url: "https://selenearchive.github.io/guide" };

const SAFETY =
  "Stop if anything hurts or your voice turns hoarse, and sip some water. Keep your pitch at F4 or below.";

export const LESSONS: Lesson[] = [
  {
    id: 1, level: 1, title: "Inspiration", difficulty: "easy",
    summary:
      "Collect a handful of voices you would like to sound like. Having concrete references gives your ears a target and makes later practice feel purposeful.",
    links: [GUIDE, SELENE],
    routine: "Pick a few reference voices and listen to them for a few minutes a day, noting what you like about each.",
  },
  {
    id: 2, level: 1, title: "Vocal tract length", difficulty: "hard",
    summary:
      "Resonance partly depends on how long your vocal tract is, and you can change that by moving your larynx gently. A whispered siren, sliding up and down, lets you feel the shift without any pitch involved. Think of a big dog bark versus a small dog yip and slide between them, staying relaxed.",
    links: [GUIDE, SELENE_GUIDE],
    routine: "Whisper a siren slide between big dog and small dog, keeping your neck loose and the motion easy.",
    drill: "whisperSiren",
    safety: SAFETY,
  },
  {
    id: 3, level: 1, title: "Pitch", difficulty: "medium",
    summary:
      "Learn to find and hold a steady pitch in a comfortable range. Staying inside roughly F3 to F4 keeps things manageable while you build control.",
    links: [GUIDE, SELENE_GUIDE],
    routine: "Hold single notes inside the F3-F4 band and try to keep each one steady.",
    drill: "pitchHold",
    safety: SAFETY,
  },
  {
    id: 4, level: 2, title: "Resonance", difficulty: "hard",
    summary:
      "Resonance is the brightness or darkness of your sound, shaped by your throat and mouth. Here you hold a comfortable pitch and nudge the sound toward brighter while keeping it relaxed.",
    links: [GUIDE, SELENE_GUIDE],
    routine: "Hold a pitch in the band and gently shift toward a brighter sound, then relax back.",
    drill: "resonanceHold",
    safety: SAFETY,
  },
  {
    id: 5, level: 2, title: "Open quotient", difficulty: "easy",
    summary:
      "Open quotient describes how breathy or pressed the sound at your vocal folds is. The guide checks it with an outside spectrogram app, so this one is about listening and comparing rather than a live meter here.",
    links: [GUIDE, SELENE],
    routine: "Say a short phrase in a softer, airier way and a firmer way, and notice the difference.",
  },
  {
    id: 6, level: 2, title: "Intonation", difficulty: "medium",
    summary:
      "Intonation is how your pitch moves across a sentence. Varied, natural movement makes speech feel expressive, so you practice shaping contours and using a wider range.",
    links: [GUIDE, SELENE_GUIDE],
    routine: "Read a sentence with deliberate rises and falls, then check the pitch trace for the range you used.",
    drill: "intonation",
  },
  {
    id: 7, level: 3, title: "Articulation", difficulty: "medium",
    summary:
      "Clear, lively consonants and vowels shape how your voice comes across. This lesson is about shaping words crisply without tension.",
    links: [GUIDE, SELENE],
    routine: "Repeat a few phrases slowly and precisely, then compare them with the phrase match tool.",
  },
  {
    id: 8, level: 3, title: "Vocal twang", difficulty: "easy",
    summary:
      "Twang is a bright, focused quality made by narrowing the space at the top of your throat. It adds carry and brightness without needing more volume.",
    links: [GUIDE, SELENE_GUIDE],
    routine: "Try a playful, nasal-ish tone on a few words and notice the brighter edge it gives.",
  },
  {
    id: 9, level: 3, title: "Throat closure", difficulty: "hard",
    summary:
      "Throat closure is about how your throat tightens or opens while you speak. Learning to notice it helps you keep your voice free and sustainable.",
    links: [GUIDE, SELENE],
    routine: "Speak a few lines and check for tightness in your throat, easing off whenever you feel it.",
  },
  {
    id: 10, level: 4, title: "Exploration", difficulty: "easy",
    summary:
      "Play with everything you have learned and see what sounds like you. Short mantra phrases give you something simple to repeat while you experiment.",
    links: [GUIDE, SELENE],
    routine: "Repeat a mantra phrase in different ways and keep the versions that feel natural.",
  },
  {
    id: 11, level: 4, title: "Polishing", difficulty: "medium",
    summary:
      "Refine your favorite sound by comparing it with your reference voices. Small, steady adjustments matter more than big changes here.",
    links: [GUIDE, SELENE],
    routine: "Record a short take, compare it with a reference, and adjust one small thing.",
  },
  {
    id: 12, level: 4, title: "Performance", difficulty: "hard",
    summary:
      "Bring your voice into real conversations. The guide frames this as a checklist of seven stages you can work through at your own pace.",
    links: [GUIDE, SELENE_GUIDE],
    routine: "Use your new voice in a low-stakes conversation, then note what went well.",
  },
];

export function nextLesson(done: ReadonlySet<number>): Lesson {
  return LESSONS.find((l) => !done.has(l.id)) ?? LESSONS[LESSONS.length - 1];
}

const KEY = "vc:lessonsDone";

export function loadDone(): Set<number> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return Array.isArray(raw) ? new Set(raw.filter((n): n is number => Number.isInteger(n))) : new Set();
  } catch {
    return new Set();
  }
}

export function saveDone(ids: ReadonlySet<number>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...ids]));
  } catch {
    // storage unavailable: progress just won't persist
  }
}
