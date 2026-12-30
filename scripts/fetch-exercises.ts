// Downloads the exercise dataset at the pinned commit into src/data/exercises.json.
import { writeFile } from 'node:fs/promises'
import { DATASET_COMMIT, DATASET_JSON_URL } from '../src/config/dataset.ts'

const res = await fetch(DATASET_JSON_URL)
if (!res.ok) throw new Error(`Download failed: ${res.status} ${res.statusText}`)
const data = (await res.json()) as unknown[]
await writeFile(new URL('../src/data/exercises.json', import.meta.url), JSON.stringify(data))
console.log(`Saved ${data.length} exercises from commit ${DATASET_COMMIT}`)
