import { useEffect, useState } from 'react'
import { readJson, writeJson } from '../state/storage.ts'

export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => readJson<T>(key, initial))
  useEffect(() => writeJson(key, value), [key, value])
  return [value, setValue] as const
}
