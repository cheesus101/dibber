/** Reads and checks content files. Used by the build and the tests, not the app. */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { courseSchema, lessonSchema, type Course, type CourseMap, type Lesson } from './schema.ts';

export const contentDir = resolve(import.meta.dirname, '../../content');

export function parseContent(file: string, source = readFileSync(file, 'utf8')): Lesson | Course {
  const schema = file.endsWith('course.yaml') ? courseSchema : lessonSchema;
  const result = (schema as z.ZodType<Lesson | Course>).safeParse(parse(source));
  if (!result.success) throw new Error(`${file} doesn’t match the lesson format:\n${z.prettifyError(result.error)}`);
  return result.data;
}

/** The course with each lesson's title and step ids filled in, for the map. */
export function buildCourseMap(course: Course, lessonNamed: (id: string) => Lesson): CourseMap {
  return {
    ...course,
    units: course.units.map((unit) => ({
      ...unit,
      lessons: unit.lessons.map((id) => {
        const { kind, title, minutes, steps } = lessonNamed(id);
        return { id, kind, title, minutes, steps: steps.map((step) => step.id) };
      }),
    })),
  };
}

export const readCourse = () => parseContent(join(contentDir, 'course.yaml')) as Course;

export const readLessons = () =>
  readdirSync(join(contentDir, 'lessons'))
    .filter((name) => name.endsWith('.yaml'))
    .map((name) => ({ file: name, lesson: parseContent(join(contentDir, 'lessons', name)) as Lesson }));
