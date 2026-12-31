import type { CourseMap, Lesson, LessonCard } from './schema.ts';

const only = <T>(modules: Record<string, unknown>) => Object.values(modules) as T[];

export const course = only<CourseMap>(import.meta.glob('/content/course.yaml', { eager: true, import: 'default' }))[0]!;

/** Every lesson in the order it's meant to be taken, with where it sits in the course. */
export const cards = course.units.flatMap((unit, index) =>
  unit.lessons.map((card, position) => ({ ...card, unit: index + 1, number: position + 1 })),
);
export type PlacedCard = LessonCard & { unit: number; number: number };
export const placeName = (card: PlacedCard) => `Unit ${card.unit}, ${card.kind === 'project' ? 'project' : `lesson ${card.number}`}`;

const files = import.meta.glob('/content/lessons/*.yaml', { import: 'default' });

/** Lessons load one at a time, so the app stays small as the course grows. */
export async function loadLesson(id: string): Promise<Lesson> {
  const load = files[`/content/lessons/${id}.yaml`];
  if (!load) throw new Error(`There is no lesson called ${id}`);
  return (await load()) as Lesson;
}
