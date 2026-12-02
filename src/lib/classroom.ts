import type { CourseModule } from './masterclass-catalog';
import type { MasterclassSlug } from './masterclasses';

export type ClassroomCourse = {
  slug: MasterclassSlug;
  courseId: string;
  title: string;
  creator: string;
  accent: string;
  modules: CourseModule[];
};
