import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Classroom } from '../../../../components/learn/Classroom';
import { getClassroom } from '../../../../lib/masterclasses-server';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const course = await getClassroom(slug);
  return { title: course ? course.title : 'Masterclass' };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = await getClassroom(slug);
  if (!course) notFound();
  return <Classroom course={course} lessonId={null} />;
}
