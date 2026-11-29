import { json } from '@sveltejs/kit';
import { AcademiaError } from '$lib/server/academia.mjs';
import { answerQuestion, saveProgress, saveQuestionsPreference, saveSeen } from '$lib/server/actividad.mjs';
import { answerVideoQuestion, startVideoQuestion } from '$lib/server/preguntas-video.mjs';

function respond(data, status = 200) {
  return json(data, { status, headers: { 'cache-control': 'private, no-store' } });
}

export async function POST({ locals, params, request, url }) {
  if (!locals.user) return respond({ error: 'Inicia sesión para guardar la actividad.' }, 401);
  if (request.headers.get('origin') !== url.origin) {
    return respond({ error: 'Origen de la solicitud no autorizado.' }, 403);
  }
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return respond({ error: 'La solicitud debe contener JSON.' }, 415);
  }
  const input = await request.json().catch(() => null);
  if (!input || Array.isArray(input) || typeof input !== 'object') {
    return respond({ error: 'Actividad no válida.' }, 400);
  }

  const userId = locals.user.id;
  try {
    const result = await locals.academia.withVideoAccess(userId, params.courseId, params.videoId, (tx, { video }) => {
      switch (input.action) {
        case 'progress': return saveProgress(tx, userId, video, input);
        case 'seen': return saveSeen(tx, userId, video.id, input);
        case 'preference': return saveQuestionsPreference(tx, userId, input.enabled);
        case 'question': return startVideoQuestion(tx, userId, video, input);
        case 'answer': return Object.hasOwn(input, 'appearanceId')
          ? answerVideoQuestion(tx, userId, video, input)
          : answerQuestion(tx, userId, video.id, input);
        default: throw new AcademiaError(400, 'Actividad no válida.');
      }
    });
    return respond(result);
  } catch (cause) {
    if (cause instanceof AcademiaError) return respond({ error: cause.message }, cause.status);
    throw cause;
  }
}
