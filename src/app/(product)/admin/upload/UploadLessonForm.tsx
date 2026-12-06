'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { Upload } from 'lucide-react';
import { Button } from '../../../../components/ui/Button';
import { Checkbox } from '../../../../components/ui/Choice';
import { Input } from '../../../../components/ui/Input';
import { Select } from '../../../../components/ui/Select';
import { Textarea } from '../../../../components/ui/Textarea';
import { onAuthStateChanged, getAuth, type User } from 'firebase/auth';
import { getFirebaseWebApp } from '../../../../lib/firebase-client';
import { masterclasses } from '../../../../lib/masterclasses';
import { isGaplessReplayUrl } from '../../../../lib/lesson-study';

const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const MAX_BYTES = 2 * 1024 * 1024 * 1024;

type AdminCourseOption = { slug: string; title: string; sections: string[] };
type FormState = {
  title: string;
  description: string;
  slug: string;
  category: string;
  freePreview: boolean;
  gaplessReplayUrl: string;
};

const previewCourses: AdminCourseOption[] = masterclasses.map((course) => ({
  slug: course.slug,
  title: course.title,
  sections: ['Getting started', 'Tournament strategy'],
}));

const empty: FormState = { title: '', description: '', slug: '', category: '', freePreview: false, gaplessReplayUrl: '' };

async function readError(response: Response, fallback: string) {
  try {
    const body = await response.json() as { error?: string };
    if (body.error) return body.error;
  } catch { /* ignore */ }
  return fallback;
}

async function authHeaders(user: User, forceRefresh = false) {
  const token = await user.getIdToken(forceRefresh);
  if (!token) throw new Error('You need to be signed in.');
  return { Authorization: `Bearer ${token}` };
}

function formatBytes(value: number) {
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function UploadLessonForm() {
  const fileInput = useRef<HTMLInputElement>(null);
  const searchParams = useSearchParams();
  const designPreview = process.env.NODE_ENV !== 'production' && searchParams.get('preview') === '1';
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [courses, setCourses] = useState<AdminCourseOption[]>(designPreview ? previewCourses : []);
  const [accessError, setAccessError] = useState('');
  const [coursesReady, setCoursesReady] = useState(designPreview);
  const [form, setForm] = useState<FormState>(empty);
  const [file, setFile] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof FormState | 'file', string>>>({});
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    try {
      return onAuthStateChanged(getAuth(getFirebaseWebApp()), (next) => {
        setUser(next);
        setAuthReady(true);
      }, () => {
        setUser(null);
        setAuthReady(true);
      });
    } catch {
      setUser(null);
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    if (designPreview) {
      setCourses(previewCourses);
      setAccessError('');
      setCoursesReady(true);
      return;
    }
    if (!authReady) return;
    if (!user) {
      setCourses([]);
      setAccessError('');
      setCoursesReady(true);
      return;
    }
    const controller = new AbortController();
    setCoursesReady(false);
    void (async () => {
      try {
        let response = await fetch('/api/admin/courses', {
          headers: await authHeaders(user),
          cache: 'no-store',
          signal: controller.signal,
        });
        if (response.status === 401) {
          response = await fetch('/api/admin/courses', {
            headers: await authHeaders(user, true),
            cache: 'no-store',
            signal: controller.signal,
          });
        }
        if (!response.ok) {
          if (!controller.signal.aborted) {
            const message = await readError(response, 'Only administrators can upload lessons.');
            setAccessError(response.status === 401 ? 'Your session expired. Sign in again to upload lessons.' : message);
            setCourses([]);
            setCoursesReady(true);
          }
          return;
        }
        const body = await response.json() as { courses?: AdminCourseOption[] };
        if (!controller.signal.aborted) {
          setCourses(Array.isArray(body.courses) ? body.courses : []);
          setAccessError('');
          setCoursesReady(true);
        }
      } catch {
        if (!controller.signal.aborted) {
          setAccessError('Could not verify administrator access.');
          setCourses([]);
          setCoursesReady(true);
        }
      }
    })();
    return () => controller.abort();
  }, [authReady, user, designPreview]);

  const selected = useMemo(() => courses.find((course) => course.slug === form.slug), [courses, form.slug]);
  const sectionOptions = selected?.sections || [];

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
    setError('');
    setSuccess('');
  }

  function chooseFile(next?: File) {
    if (!next) return;
    if (!VIDEO_TYPES.includes(next.type) || next.size <= 0 || next.size > MAX_BYTES) {
      setFieldErrors((current) => ({ ...current, file: 'Choose an MP4, WebM, or MOV video under 2 GB.' }));
      setFile(null);
      return;
    }
    setFile(next);
    setFieldErrors((current) => ({ ...current, file: undefined }));
    setError('');
    setSuccess('');
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (designPreview) {
      setError('Design preview only. Sign in as an administrator to upload.');
      return;
    }
    if (!user) {
      setError('Sign in with an administrator account to upload.');
      return;
    }

    const nextErrors: Partial<Record<keyof FormState | 'file', string>> = {};
    if (!form.title.trim()) nextErrors.title = 'Enter a lesson name.';
    if (!form.slug) nextErrors.slug = 'Choose a masterclass.';
    if (!form.category.trim()) nextErrors.category = 'Enter a category.';
    if (!file) nextErrors.file = 'Choose a video to upload.';
    if (form.gaplessReplayUrl.trim()) {
      if (!isGaplessReplayUrl(form.gaplessReplayUrl.trim())) nextErrors.gaplessReplayUrl = 'Enter a valid GAPLESS replay or replay analyzer URL.';
    }
    if (Object.keys(nextErrors).length) {
      setFieldErrors(nextErrors);
      return;
    }

    setBusy(true);
    setError('');
    setSuccess('');
    setProgress('Preparing upload…');

    try {
      const headers = await authHeaders(user);
      const prepare = await fetch('/api/admin/lessons/upload-url', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: form.slug,
          title: form.title,
          fileName: file!.name,
          contentType: file!.type,
          size: file!.size,
        }),
      });
      if (!prepare.ok) throw new Error(await readError(prepare, 'Could not start the video upload.'));
      const upload = await prepare.json() as { uploadUrl?: string; publicUrl?: string; lessonId?: string; contentType?: string };
      if (!upload.uploadUrl || !upload.publicUrl || !upload.lessonId) throw new Error('Could not start the video upload.');

      setProgress(`Uploading ${formatBytes(file!.size)}…`);
      const put = await fetch(upload.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': upload.contentType || file!.type },
        body: file,
      });
      if (!put.ok) throw new Error('The video could not be uploaded. Try again.');

      setProgress('Saving lesson details…');
      const publish = await fetch('/api/admin/lessons', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: form.slug,
          title: form.title.trim(),
          description: form.description.trim(),
          category: form.category.trim(),
          freePreview: form.freePreview,
          lessonId: upload.lessonId,
          videoUrl: upload.publicUrl,
          gaplessReplayUrl: form.gaplessReplayUrl.trim(),
        }),
      });
      if (!publish.ok) throw new Error(await readError(publish, 'Could not publish this lesson.'));
      const result = await publish.json() as { title?: string; category?: string; href?: string };
      setSuccess(`Published “${result.title || form.title}” in ${result.category || form.category}.`);
      setForm((current) => ({ ...empty, slug: current.slug }));
      setFile(null);
      if (fileInput.current) fileInput.current.value = '';
      setProgress('');
      const refresh = await fetch('/api/admin/courses', { headers, cache: 'no-store' });
      if (refresh.ok) {
        const body = await refresh.json() as { courses?: AdminCourseOption[] };
        setCourses(Array.isArray(body.courses) ? body.courses : []);
      }
    } catch (reason) {
      setProgress('');
      setError(reason instanceof Error && reason.message ? reason.message : 'Could not upload this lesson.');
    } finally {
      setBusy(false);
    }
  }

  if (!designPreview && (!authReady || (user && !coursesReady && !accessError))) {
    return <div className="admin-upload__loading"><p>Checking access…</p></div>;
  }

  if (!designPreview && !user) {
    return (
      <div className="admin-upload__locked">
        <h2>Sign in required</h2>
        <p>Sign in with an administrator account to upload masterclass lessons.</p>
        <Button href="/login" variant="primary">Sign in</Button>
      </div>
    );
  }

  if (!designPreview && accessError) {
    return (
      <div className="admin-upload__locked">
        <h2>Administrator access needed</h2>
        <p>{accessError}</p>
        {accessError.toLowerCase().includes('sign in') && <Button href="/login" variant="primary">Sign in</Button>}
      </div>
    );
  }

  return (
    <form className="admin-upload__form" onSubmit={onSubmit} noValidate>
      <div className="admin-upload__file">
        <span className="type-label" id="admin-upload-video-label">Video</span>
        <div className="admin-upload__file-box" aria-labelledby="admin-upload-video-label">
          <Button type="button" variant="secondary" leadingIcon={<Upload />} disabled={busy} onClick={() => fileInput.current?.click()}>
            {file ? 'Change video' : 'Choose video'}
          </Button>
          <p className="admin-upload__file-name">{file ? `${file.name} · ${formatBytes(file.size)}` : 'No video selected'}</p>
        </div>
        <input
          ref={fileInput}
          className="sr-only"
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => { chooseFile(event.target.files?.[0]); event.target.value = ''; }}
        />
        <p className="admin-upload__help">MP4, WebM, or MOV · Up to 2 GB</p>
        {fieldErrors.file && <p className="admin-upload__error" role="alert">{fieldErrors.file}</p>}
      </div>

      <Input
        label="Lesson name"
        value={form.title}
        maxLength={120}
        error={fieldErrors.title}
        disabled={busy}
        onChange={(event) => update('title', event.target.value)}
      />

      <Textarea
        label="Description"
        value={form.description}
        maxLength={4000}
        rows={4}
        disabled={busy}
        onChange={(event) => update('description', event.target.value)}
      />

      <div className="admin-upload__row admin-upload__row--split">
        <Select
          label="Masterclass"
          value={form.slug}
          error={fieldErrors.slug}
          disabled={busy || courses.length === 0}
          onValueChange={(value) => {
            setForm((current) => ({ ...current, slug: value, category: '' }));
            setFieldErrors((current) => ({ ...current, slug: undefined, category: undefined }));
            setError('');
            setSuccess('');
          }}
        >
          <option value="">Select a masterclass</option>
          {courses.map((course) => <option key={course.slug} value={course.slug}>{course.title}</option>)}
        </Select>

        <Input
          label="Category"
          value={form.category}
          list="admin-upload-categories"
          maxLength={80}
          error={fieldErrors.category}
          disabled={busy || !form.slug}
          placeholder={form.slug ? 'Section name' : 'Choose a masterclass first'}
          onChange={(event) => update('category', event.target.value)}
        />
        <datalist id="admin-upload-categories">
          {sectionOptions.map((section) => <option key={section} value={section} />)}
        </datalist>
      </div>

      <Checkbox
        label="Free preview lesson"
        checked={form.freePreview}
        disabled={busy}
        onChange={(event) => update('freePreview', event.target.checked)}
      />

      <Input
        label="GAPLESS replay embed URL (optional)"
        value={form.gaplessReplayUrl}
        error={fieldErrors.gaplessReplayUrl}
        disabled={busy}
        placeholder="https://gapless.gg/embed/fn/.../tools/replay-analyzer?job=..."
        onChange={(event) => update('gaplessReplayUrl', event.target.value)}
      />

      {progress && <p className="admin-upload__status" aria-live="polite">{progress}</p>}
      {error && <p className="admin-upload__error" role="alert">{error}</p>}
      {success && <p className="admin-upload__success" role="status">{success}</p>}

      <div className="admin-upload__actions">
        <Button type="submit" variant="primary" loading={busy} disabled={busy}>Upload lesson</Button>
      </div>
    </form>
  );
}
