import {
  approveBankQuestion,
  archiveBankQuestion,
  archiveQuestionCue,
  createQuestionBank,
  createQuestionCue,
  getGeneratedQuestionCount,
  questionEditor,
  requireQuestionBank,
  saveBankQuestion,
  saveGeneratedBankQuestions,
} from '$lib/server/bancos-preguntas.mjs';
import { AcademiaError } from '$lib/server/academia.mjs';
import { suggestQuestions } from '$lib/server/ia-p2.mjs';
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
  bank: edit((tx, course, form) => createQuestionBank(tx, course, field(form, 'name'),
    field(form, 'usage') || 'playback'), 'Banco creado.'),
  question: edit((tx, course, form) => saveBankQuestion(tx, course, {
    bankId: field(form, 'bankId'),
    questionId: field(form, 'questionId'),
    expectedVersion: number(form, 'version'),
    prompt: field(form, 'prompt'),
    options: field(form, 'options').split(/\r?\n/u),
    correct: number(form, 'correct'),
    feedback: field(form, 'feedback'),
    difficulty: number(form, 'difficulty') ?? 3,
    competency: field(form, 'competency'),
  }), 'Pregunta guardada.'),
  generate: withForm(async (event, form) => {
    const user = requireUser(event);
    const { courseId } = event.params;
    const bankId = field(form, 'bankId');
    const requestId = field(form, 'requestId');
    const topic = field(form, 'topic');
    const context = field(form, 'context');
    const difficulty = number(form, 'difficulty');
    const count = number(form, 'count');
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/iu.test(requestId) ||
        !topic || topic.length > 120 || context.length > 2000 ||
        !Number.isInteger(difficulty) || difficulty < 1 || difficulty > 5 ||
        !Number.isInteger(count) || count < 1 || count > 5) {
      throw new AcademiaError(400, 'Indica un tema, la dificultad y entre una y cinco preguntas.');
    }
    const prepared = await event.locals.academia.withCourseAccess(user.id, courseId, 'read', async (tx, course) => {
      if (!course.mayEdit) throw new AcademiaError(403, 'Esta acción requiere la asignación docente al curso.');
      await requireQuestionBank(tx, courseId, bankId);
      const previous = await getGeneratedQuestionCount(tx, bankId, requestId);
      if (previous !== null) return { saved: previous };
      return { suggestions: await suggestQuestions(tx, courseId, { topic, difficulty, count, context }) };
    });
    const generated = prepared.saved ?? await event.locals.academia.withCourseAccess(user.id, courseId, 'edit',
      (tx, course) => saveGeneratedBankQuestions(tx, course, bankId, requestId, prepared.suggestions));
    return { message: generated === 1 ? 'Se añadió una pregunta al banco.' : `Se añadieron ${generated} preguntas al banco.` };
  }),
  archiveQuestion: edit((tx, course, form) =>
    archiveBankQuestion(tx, course, field(form, 'questionId'), number(form, 'version')), 'Pregunta archivada.'),
  approveQuestion: edit((tx, course, form) =>
    approveBankQuestion(tx, course, field(form, 'questionId'), number(form, 'version')), 'Pregunta aprobada.'),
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
