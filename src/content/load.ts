import type { Course, Lesson } from './schema.ts';

const only = <T>(modules: Record<string, unknown>) => Object.values(modules) as T[];

export const course = only<Course>(import.meta.glob('/content/course.yaml', { eager: true, import: 'default' }))[0]!;

const files = import.meta.glob('/content/lessons/*.yaml', { import: 'default' });

/** Lessons load one at a time, so the app stays small as the course grows. */
export async function loadLesson(id: string): Promise<Lesson> {
  const load = files[`/content/lessons/${id}.yaml`];
  if (!load) throw new Error(`There is no lesson called ${id}`);
  return (await load()) as Lesson;
}
