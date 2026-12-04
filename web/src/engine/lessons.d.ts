// Types for the built-in lesson library (lessons.js).
import type { PlanItem } from "./index.js"

/** A picture a teacher added to their lesson. The file itself is kept apart (in the browser, and in the teacher's account). */
export interface Visual {
  id: string
  /** what it shows, in the words the teacher will say; commas separate other ways of saying it ("magma, lava") */
  name: string
  /** its size in pixels */
  w: number
  h: number
}

export interface Lesson {
  id: string
  subject: string
  grade?: string
  title: string
  text: string
  /** the scene for each sentence, by sentence number from 1: hand-tuned for the built-in lessons; for a teacher's own, where
   * their pictures go and what they chose for each sentence */
  plan?: Record<number, PlanItem>
  /** the teacher's own pictures for this lesson */
  visuals?: Visual[]
}

export declare const LESSONS: Lesson[]
