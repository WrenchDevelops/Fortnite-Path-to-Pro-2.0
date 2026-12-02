import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Classroom } from '../../../../../components/learn/Classroom';
import { getClassroom } from '../../../../../lib/masterclasses-server';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string; lessonId: string }> }): Promise<Metadata> {
  const { slug, lessonId } = await params;
  const course = await getClassroom(slug);
  const lesson = course?.modules.flatMap((module) => module.lessons).find((item) => item.id === lessonId);
  return { title: lesson && course ? `${lesson.title} · ${course.title}` : 'Lesson' };
}

export default async function Page({ params }: { params: Promise<{ slug: string; lessonId: string }> }) {
  const { slug, lessonId } = await params;
  const course = await getClassroom(slug);
  if (!course) notFound();
  const exists = course.modules.some((module) => module.lessons.some((lesson) => lesson.id === lessonId));
  if (!exists) notFound();
  return <Classroom course={course} lessonId={lessonId} />;
}
