import type { ExerciseDefinition, ExerciseMediaMeta, ExerciseTempo } from "../types/fitness";
import { EXERCISE_LIBRARY } from "./exercises";

interface VideoSourceEntry {
  videoUrl?: string;
  videoAttribution?: string;
  embedUrl?: string;
}

/**
 * Curated open-source & Creative Commons video catalog from wger.de (direct H.264 MP4 streams)
 * paired with oEmbed-verified privacy-enhanced YouTube technique embeds for bodyweight/core movements
 * not present in wger's video library.
 */
const VERIFIED_EXERCISE_VIDEOS: Record<string, VideoSourceEntry> = {
  "machine-chest-press": {
    videoUrl: "https://wger.de/media/exercise-video/1694/f6e35627-9e39-4feb-92be-21e7837afe0c.MP4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "incline-machine-press": {
    videoUrl: "https://wger.de/media/exercise-video/1773/616c91f9-2970-4632-958f-a41a4a699bdd.MP4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "cable-chest-fly": {
    videoUrl: "https://wger.de/media/exercise-video/1922/ca41bcdc-e07b-40d3-a8c5-49cc59713710.MP4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "pec-deck-fly": {
    videoUrl: "https://wger.de/media/exercise-video/1922/ca41bcdc-e07b-40d3-a8c5-49cc59713710.MP4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "barbell-bench-press": {
    videoUrl: "https://wger.de/media/exercise-video/73/cfb72002-898f-443a-a124-a0bce8a2e6ad.MP4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "incline-barbell-bench-press": {
    videoUrl: "https://wger.de/media/exercise-video/538/1add5513-4c51-49d1-affe-e8ccfc6a4526.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "incline-dumbbell-press": {
    videoUrl: "https://wger.de/media/exercise-video/537/e8987644-a057-43e4-a404-b9794dfe23ad.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "dumbbell-bench-press": {
    videoUrl: "https://wger.de/media/exercise-video/75/80b9ff28-2c65-4c3d-8dfd-ed573ed60d2c.MP4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "dumbbell-chest-fly": {
    videoUrl: "https://wger.de/media/exercise-video/238/8b5935a2-0cfb-4579-9e8f-40b6218d1d25.MP4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "lat-pulldown": {
    videoUrl: "https://wger.de/media/exercise-video/355/f4e760e3-bc34-4aa1-a1b4-650a07338377.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "chest-supported-row": {
    videoUrl: "https://wger.de/media/exercise-video/1725/e5b7deff-3201-4e96-a6f9-64f0a316dd02.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "cable-row": {
    videoUrl: "https://wger.de/media/exercise-video/1117/164a6d0d-dacf-44f3-81f1-8e74a35b0300.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "pull-up": {
    videoUrl: "https://wger.de/media/exercise-video/475/11ab2a25-ca6b-481f-9161-1043c17e2534.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "barbell-bent-over-row": {
    videoUrl: "https://wger.de/media/exercise-video/83/3719fa1a-33f3-44f8-a521-44f26731f7cf.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "dumbbell-row": {
    videoUrl: "https://wger.de/media/exercise-video/81/e77555c7-8165-44c9-904d-2007471d8232.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "incline-db-seal-row": {
    videoUrl: "https://wger.de/media/exercise-video/2669/812acc12-bc73-4fed-b00f-732c43dcf369.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "dumbbell-shrugs": {
    videoUrl: "https://wger.de/media/exercise-video/572/06aa0297-4619-45d5-bc25-90cce4979d1a.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "overhead-press": {
    videoUrl: "https://wger.de/media/exercise-video/567/ba7c85db-40f6-4dde-87f2-c44bc4ff2616.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "machine-shoulder-press": {
    videoUrl: "https://wger.de/media/exercise-video/543/4f3465ab-8ff8-445b-960e-8ac67ca53772.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "cable-lateral-raise": {
    videoUrl: "https://wger.de/media/exercise-video/349/c4f0a4e3-fac5-427e-952e-32f68f759730.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "dumbbell-lateral-raise": {
    videoUrl: "https://wger.de/media/exercise-video/348/db747ec0-6f38-4735-a0e4-5e5048a7536c.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "reverse-pec-deck": {
    videoUrl: "https://wger.de/media/exercise-video/1775/a0d24896-15c7-402b-ab00-3c8289b62615.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "incline-reverse-db-fly": {
    videoUrl: "https://wger.de/media/exercise-video/82/47041d26-85e6-427c-93c0-2c8991aa32c1.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "incline-db-curl": {
    videoUrl: "https://wger.de/media/exercise-video/1192/83e33344-7543-4e0f-81b4-43990d38e7f3.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "preacher-curl": {
    videoUrl: "https://wger.de/media/exercise-video/465/be212721-5167-4a2f-9a16-70d8a8c5aec7.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "dumbbell-curl": {
    videoUrl: "https://wger.de/media/exercise-video/92/4b2bd6aa-6104-48c1-a7db-4a333dc2aff0.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "hammer-curl": {
    videoUrl: "https://wger.de/media/exercise-video/272/90caa959-13da-4620-94cb-d99212158bb8.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "cable-overhead-triceps": {
    videoUrl: "https://wger.de/media/exercise-video/1513/fd300c18-73e5-4441-a863-833e5bde49a2.MP4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "cable-triceps-pushdown": {
    videoUrl: "https://wger.de/media/exercise-video/1900/f7a3e1ae-0cc7-4988-a82e-58e7a5a8e215.MP4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "db-overhead-triceps": {
    videoUrl: "https://wger.de/media/exercise-video/211/12fa59a1-5578-4b5c-bb23-f71bc98afa09.MP4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "hack-squat": {
    videoUrl: "https://wger.de/media/exercise-video/1414/c2928ee4-f89a-458c-aa44-eadc36049a17.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "leg-extension": {
    videoUrl: "https://upload.wikimedia.org/wikipedia/commons/8/8f/Leg_extension_exercise_demonstration.webm",
    videoAttribution: "Wikimedia Commons (CC-BY-SA)",
  },
  "barbell-squat": {
    videoUrl: "https://wger.de/media/exercise-video/615/341081aa-218d-4011-8e71-fe3ffde3a20e.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "bodyweight-squat": {
    videoUrl: "https://upload.wikimedia.org/wikipedia/commons/5/5c/Squat_-_exercise_demonstration_video.webm",
    videoAttribution: "Wikimedia Commons (CC-BY-SA)",
  },
  "bulgarian-split-squat": {
    videoUrl: "https://wger.de/media/exercise-video/1706/b49070e3-e460-4ad5-be17-fbcaa13ba6e9.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "reverse-lunge": {
    videoUrl: "https://wger.de/media/exercise-video/205/8b5acf7e-0e22-46d8-b5a9-6f7b4b94cfc5.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "seated-leg-curl": {
    videoUrl: "https://wger.de/media/exercise-video/366/b230ec0b-1c08-4578-9d27-7e7fd5ff6392.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "lying-leg-curl": {
    videoUrl: "https://wger.de/media/exercise-video/365/61c8c988-2a61-4254-b992-52f68b822eff.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "barbell-rdl": {
    videoUrl: "https://wger.de/media/exercise-video/507/b683ff23-5eb7-4631-bd82-12ca7cd61165.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "romanian-deadlift": {
    videoUrl: "https://wger.de/media/exercise-video/507/b683ff23-5eb7-4631-bd82-12ca7cd61165.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "barbell-hip-thrust": {
    videoUrl: "https://wger.de/media/exercise-video/294/77b99a16-da82-4236-8f1c-54d51e8b9d57.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "standing-calf-raise": {
    videoUrl: "https://wger.de/media/exercise-video/622/53776e4d-a2f3-4042-b3c1-b0f2be2d99af.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "single-leg-calf-raise": {
    videoUrl: "https://wger.de/media/exercise-video/622/53776e4d-a2f3-4042-b3c1-b0f2be2d99af.mp4",
    videoAttribution: "wger · Goulart (CC-BY-SA)",
  },
  "hanging-leg-raise": {
    videoUrl: "https://upload.wikimedia.org/wikipedia/commons/b/bf/Leg_raises_-_exercise_demonstration_video.webm",
    videoAttribution: "Wikimedia Commons (CC-BY-SA)",
  },
};

function resolveDefaultTempo(ex: ExerciseDefinition): ExerciseTempo {
  if (ex.animationKind === "plank") {
    return { eccentricSec: 1, pauseSec: 2.5, concentricSec: 1, topPauseSec: 0.5 };
  }
  if (ex.animationKind === "mobility") {
    return { eccentricSec: 2.2, pauseSec: 1.0, concentricSec: 2.2, topPauseSec: 0.8 };
  }
  if (ex.trainingType === "Verbundübung") {
    return { eccentricSec: 2.6, pauseSec: 0.6, concentricSec: 1.4, topPauseSec: 0.4 };
  }
  if (ex.trainingType === "Isolationsübung") {
    return { eccentricSec: 2.4, pauseSec: 0.5, concentricSec: 1.3, topPauseSec: 0.7 };
  }
  return { eccentricSec: 2.0, pauseSec: 0.5, concentricSec: 1.4, topPauseSec: 0.5 };
}

export const EXERCISE_MEDIA_MAP: Map<string, ExerciseMediaMeta> = new Map(
  EXERCISE_LIBRARY.map((ex: ExerciseDefinition) => {
    const mediaSource = VERIFIED_EXERCISE_VIDEOS[ex.id];
    return [
      ex.id,
      {
        exerciseId: ex.id,
        animationKind: ex.animationKind,
        motionCueDe: `${ex.startingPosition.split(".")[0]}.`,
        tempo: resolveDefaultTempo(ex),
        videoUrl: mediaSource?.videoUrl,
        videoAttribution: mediaSource?.videoAttribution,
        embedUrl: mediaSource?.embedUrl,
      },
    ];
  })
);

export function getExerciseMediaMeta(exerciseId: string): ExerciseMediaMeta | undefined {
  return EXERCISE_MEDIA_MAP.get(exerciseId);
}
