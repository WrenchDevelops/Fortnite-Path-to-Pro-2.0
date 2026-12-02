import type { Metadata } from 'next';
import { Suspense } from 'react';
import { UploadLessonForm } from './UploadLessonForm';
import './admin-upload.css';

export const metadata: Metadata = {
  title: 'Upload lesson',
  robots: { index: false, follow: false },
};

export default function AdminUploadPage() {
  return (
    <section className="app-page-frame admin-upload" aria-labelledby="admin-upload-title">
      <div className="admin-upload__inner">
        <div className="admin-upload__intro">
          <h1 id="admin-upload-title">Upload lesson</h1>
          <p>Add a video lesson with a name, description, masterclass, and category.</p>
        </div>
        <Suspense fallback={<div className="admin-upload__loading"><p>Checking access…</p></div>}>
          <UploadLessonForm />
        </Suspense>
      </div>
    </section>
  );
}
