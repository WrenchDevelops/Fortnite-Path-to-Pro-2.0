'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Dialog } from 'radix-ui';
import { Flag, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import { chatAction, uploadReportEvidence } from '../../lib/chat/client';
import { evidenceRequired, MAX_REPORT_EVIDENCE, REPORT_CATEGORIES, type ReportCategory } from '../../lib/chat/reports';
import { fortniteTrackerError } from '../../lib/profile/banner';

type Props = {
  name: string;
  conversationId: string;
  messageId?: string;
  hideTrigger?: boolean;
  open: boolean;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onBusy: (busy: boolean) => void;
  onSubmitted: () => void;
  onError: (message: string) => void;
};

export function ReportPlayerDialog({ name, conversationId, messageId, hideTrigger, open, busy, onOpenChange, onBusy, onSubmitted, onError }: Props) {
  const categoryId = useId();
  const reasonId = useId();
  const trackerId = useId();
  const fileId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<ReportCategory | ''>('');
  const [reason, setReason] = useState('');
  const [trackerUrl, setTrackerUrl] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [localError, setLocalError] = useState('');
  const needsEvidence = category ? evidenceRequired(category) : false;

  useEffect(() => {
    if (open) return;
    setCategory('');
    setReason('');
    setTrackerUrl('');
    setFiles([]);
    setLocalError('');
    if (fileInput.current) fileInput.current.value = '';
  }, [open]);

  function chooseFiles(list: FileList | null) {
    const next = Array.from(list || []).slice(0, MAX_REPORT_EVIDENCE);
    setFiles(next);
    setLocalError('');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!category) {
      setLocalError('Choose a report reason.');
      return;
    }
    if (needsEvidence) {
      const trackerProblem = fortniteTrackerError(trackerUrl);
      if (!files.length && (!trackerUrl.trim() || trackerProblem)) {
        setLocalError(trackerUrl.trim() ? trackerProblem : 'Add a Fortnite Tracker link or screenshot for an inaccurate PR report.');
        return;
      }
      if (trackerUrl.trim() && trackerProblem) {
        setLocalError(trackerProblem);
        return;
      }
    }
    onBusy(true);
    setLocalError('');
    try {
      const evidenceKeys = files.length ? await Promise.all(files.map((file) => uploadReportEvidence(file))) : [];
      await chatAction('report', {
        id: conversationId,
        ...(messageId ? { messageId } : {}),
        category,
        reason,
        evidenceKeys,
        evidenceUrl: trackerUrl.trim(),
      });
      onOpenChange(false);
      onSubmitted();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not send your report.';
      setLocalError(message);
      onError(message);
    } finally {
      onBusy(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {!hideTrigger && <Dialog.Trigger asChild>
        <button className="inbox-icon" aria-label="Report player"><Flag /></button>
      </Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="inbox-dialog-overlay" />
        <Dialog.Content className="inbox-dialog">
          <Dialog.Title>Report {name}</Dialog.Title>
          <Dialog.Description>Tell us what happened so it can be reviewed by an admin.</Dialog.Description>
          <form onSubmit={(event) => void submit(event)}>
            <Select id={categoryId} label="Reason" value={category} onValueChange={(value) => setCategory(value as ReportCategory | '')}>
              <option value="">Select a reason</option>
              {REPORT_CATEGORIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </Select>
            <label htmlFor={reasonId}>{needsEvidence ? 'What looks inaccurate?' : 'What happened?'}</label>
            <textarea id={reasonId} value={reason} minLength={3} maxLength={1000} required onChange={(event) => setReason(event.target.value)} />
            {needsEvidence ? (
              <div className="inbox-report-evidence">
                <label htmlFor={trackerId}>Fortnite Tracker link</label>
                <input id={trackerId} type="url" inputMode="url" placeholder="https://fortnitetracker.com/.../profile/..." value={trackerUrl} onChange={(event) => setTrackerUrl(event.target.value)} />
                <p className="inbox-report-help">Paste the public tracker profile that shows the real PR, or upload screenshots below.</p>
                <div className="inbox-report-files">
                  <input ref={fileInput} id={fileId} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(event) => chooseFiles(event.target.files)} />
                  <Button type="button" variant="secondary" size="small" onClick={() => fileInput.current?.click()}>
                    {files.length ? 'Change screenshots' : 'Upload screenshots'}
                  </Button>
                  <p className="inbox-report-help">PNG, JPG, or WebP · Up to {MAX_REPORT_EVIDENCE} images · 5 MB each</p>
                </div>
                {files.length > 0 ? (
                  <ul className="inbox-report-file-list">
                    {files.map((file) => (
                      <li key={`${file.name}-${file.size}-${file.lastModified}`}>
                        <span>{file.name}</span>
                        <button type="button" className="inbox-report-remove" aria-label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((item) => item !== file))}>
                          <X aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
            {localError ? <p className="inbox-error" role="alert">{localError}</p> : null}
            <div className="inbox-dialog__actions">
              <Dialog.Close asChild><Button variant="secondary">Cancel</Button></Dialog.Close>
              <Button type="submit" loading={busy}>Submit report</Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
