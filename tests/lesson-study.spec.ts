import { expect, test } from '@playwright/test';
import { activeCueIndex, conceptTakeaway, cuesFromCaption, lessonOverview, noteInlines, studyFromLesson } from '../src/lib/lesson-study';

test('lesson study keeps instructor notes, diagrams, and transcript cues', () => {
  const notes = 'In this video I cover rotates.\n\nVideo resume:\n\nFind a spot\nHold surge\n\nText resume:\nStay patient at 12:40. See https://example.com/drop-map';
  const study = studyFromLesson({
    textBody: notes,
    blocks: [
      { id: 'a', type: 'text', content: notes },
      { id: 'b', type: 'image', url: 'https://assets.fortnitepathtopro.com/content/course/diagram.png' },
      { id: 'c', type: 'image', url: 'https://evil.example/x.png' },
    ],
  });

  expect(study.notes.map((note) => note.type)).toEqual(['text', 'image']);
  expect(study.resources.map((resource) => resource.kind)).toEqual(['link', 'image']);
  const overview = lessonOverview(study.notes);
  expect(overview.lead).toContain('rotates');
  expect(overview.concepts).toEqual(['Find a spot', 'Hold surge']);
  expect(noteInlines('Stay patient at 12:40.')).toContainEqual({ type: 'time', seconds: 760, label: '12:40' });

  const ready = cuesFromCaption({ captionStatus: 'ready', polishedSegments: [{ start: 1.2, end: 2, text: 'Rotate early' }, { start: 0, end: 1, text: 'Okay' }, { start: 2, end: 3, text: '   ' }] });
  expect(ready.status).toBe('ready');
  if (ready.status === 'ready') {
    expect(ready.cues.map((cue) => cue.text)).toEqual(['Okay', 'Rotate early']);
    expect(activeCueIndex(ready.cues, 1.4)).toBe(1);
    expect(activeCueIndex(ready.cues, 8)).toBe(-1);
  }
  expect(cuesFromCaption({ captionStatus: 'processing', polishedSegments: [] }).status).toBe('pending');

  expect(conceptTakeaway('You want to pickaxe the wall once and then hold your shotgun out and go for a pre-fire.')).toEqual({
    title: 'Pickaxe the wall once',
    detail: 'Hold your shotgun out and go for a pre-fire',
  });
  expect(conceptTakeaway('Hold surge')).toEqual({ title: 'Hold surge', detail: '' });
  expect(conceptTakeaway('Pre-fire: Hold your shotgun out after the pickaxe')).toEqual({
    title: 'Pre-fire',
    detail: 'Hold your shotgun out after the pickaxe',
  });
  expect(conceptTakeaway("If the opponent doesn't have a cone in his box you can hold your stair out when he makes a righthand-peak")).toMatchObject({
    title: "If the opponent doesn't have a cone in his box",
    detail: 'You can hold your stair out when he makes a righthand-peak',
  });
});
