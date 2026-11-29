import {
  archiveBankQuestion,
  archiveQuestionCue,
  createQuestionBank,
  createQuestionCue,
  questionEditor,
  saveBankQuestion,
} from '$lib/server/bancos-preguntas.mjs';
import { field, loadAuthorized, requireUser, withForm } from '$lib/server/rutas.js';

export function load(event) {
  return loadAuthorized(event, (academia, user) =>
    academia.withCourseAccess(user.id, event.params.courseId, 'edit', questionEditor));
}

function number(form, name) {
  const value = field(form, name);
  return value ? Number(value) : null;
}

function edit(write, message) {
  return withForm(async (event, form) => {
    const user = requireUser(event);
    await event.locals.academia.withCourseAccess(user.id, event.params.courseId, 'edit',
      (tx, course) => write(tx, course, form));
    return { message };
  });
}

export const actions = {
  bank: edit((tx, course, form) => createQuestionBank(tx, course, field(form, 'name')), 'Banco creado.'),
  question: edit((tx, course, form) => saveBankQuestion(tx, course, {
    bankId: field(form, 'bankId'),
    questionId: field(form, 'questionId'),
    expectedVersion: number(form, 'version'),
    prompt: field(form, 'prompt'),
    options: field(form, 'options').split(/\r?\n/u),
    correct: number(form, 'correct'),
    feedback: field(form, 'feedback'),
  }), 'Pregunta guardada.'),
  archiveQuestion: edit((tx, course, form) =>
    archiveBankQuestion(tx, course, field(form, 'questionId'), number(form, 'version')), 'Pregunta archivada.'),
  cue: edit((tx, course, form) => {
    const target = field(form, 'target');
    return createQuestionCue(tx, course, {
      bankId: field(form, 'bankId'),
      videoId: target.startsWith('video:') ? target.slice('video:'.length) : null,
      topicId: target.startsWith('topic:') ? target.slice('topic:'.length) : null,
      atSeconds: number(form, 'atSeconds'),
      everySeconds: number(form, 'everySeconds'),
      segmentStart: number(form, 'segmentStart'),
      segmentEnd: number(form, 'segmentEnd'),
    });
  }, 'Aparición programada.'),
  archiveCue: edit((tx, course, form) => archiveQuestionCue(tx, course, field(form, 'cueId')), 'Aparición retirada.'),
};
