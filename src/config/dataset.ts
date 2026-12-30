/** Pinned commit of https://github.com/yuhonas/free-exercise-db (public domain / Unlicense). */
export const DATASET_COMMIT = 'a304abf2afcf2d2e89db658431f2a1ae52b5ebf1'

export const DATASET_JSON_URL = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${DATASET_COMMIT}/dist/exercises.json`

export const IMAGE_CDN_BASE = `https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@${DATASET_COMMIT}/exercises/`

/** Dataset image paths look like "Pushups/0.jpg". */
export function imageUrl(path: string): string {
  return IMAGE_CDN_BASE + path
}
