import { createHash } from 'node:crypto';
import { dayMilliseconds, historyDays, isValidationSubject } from '../domain/modelo-aprendizaje.mjs';

function randomSequence(seed, subjectId, courseId) {
  let state = createHash('sha256').update(JSON.stringify([seed, subjectId, courseId])).digest().readUInt32LE();
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 4_294_967_296;
  };
}

const score = (value) => Math.round(Math.min(100, Math.max(0, value)));

function eventTimeline(start, pair) {
  const rows = [];
  return {
    rows,
    add(day, hour, kind, payload = {}) {
      rows.push({
        subject_id: pair.subject_id,
        course_id: pair.course_id,
        kind,
        event_key: String(rows.length + 1),
        occurred_at: new Date(start + day * dayMilliseconds + hour * 3_600_000).toISOString(),
        payload,
      });
    },
  };
}

function playback(video, committed, random) {
  const cut = (index) => Math.round(index * 10) / 10;
  const coverage = video.duration * (committed ? 0.55 + random() * 0.4 : 0.12 + random() * 0.28);
  const start = cut(random() * (video.duration - coverage));
  const end = Math.min(video.duration, cut(start + coverage));
  const visible = cut(Math.min(300, coverage));
  return {
    videoId: video.id,
    intervals: end > start ? [[start, end]] : [],
    resumeSeconds: end,
    visibleSeconds: visible,
    hiddenSeconds: cut(random() * 35),
    idleSeconds: cut(Math.min(visible, random() * (committed ? 10 : 100))),
    pauses: Math.floor(random() * 4),
    seeks: Math.floor(random() * 3),
    replays: Number(random() < 0.2),
    rates: [random() > 0.85 ? 1.25 : 1],
    started: start < 1,
    ended: end >= video.duration,
  };
}

export function syntheticLearningEvents(pair, { seed, now }) {
  const midnight = Math.floor(now / dayMilliseconds) * dayMilliseconds;
  const start = midnight - historyDays * dayMilliseconds;
  const { rows, add } = eventTimeline(start, pair);
  const random = randomSequence(seed, pair.subject_id, pair.course_id);
  const committed = random() < 0.54;
  const sparse = random() < 0.08;
  const validation = isValidationSubject(pair.subject_id);
  const predictDay = historyDays - (validation ? 14 : 35);
  const strength = random();
  const initialScore = score(25 + 53 * strength);
  const finalScore = score((committed ? 71 : 36) + 23 * strength + (random() - 0.5) * 17);
  const examDay = predictDay + 5 + Math.floor(random() * 7);
  const attemptsInitial = pair.initial_id && random() >= 0.24;
  const attemptsFinal = pair.final_id && random() >= 0.07;
  const videos = (pair.videos ?? []).filter((video) => video.duration > 0);
  for (let day = 0; day < historyDays; day += 1) {
    const windowStart = predictDay - 14;
    const priorExample = day === windowStart + 3 || day === windowStart + 9;
    const likely =
      sparse ? 0.03
        : committed ? 0.55 + strength * 0.29
          : day >= predictDay && day < predictDay + 7 ? 0.04 : 0.16 + strength * 0.13;
    if ((!sparse && priorExample) || random() < likely) {
      add(day, 8, 'visit');
      if (videos.length) {
        const video = videos[Math.floor(random() * videos.length)];
        add(day, 9, 'playback', playback(video, committed, random));
        if (random() < (committed ? 0.55 : 0.25)) {
          add(day, 10, 'question_shown');
          if (random() < 0.85) add(day, 11, 'question_answer', { correct: random() < 0.26 + 0.69 * strength });
        }
        if (random() < 0.06) add(day, 12, 'video_mark', { videoId: video.id, seen: true });
      }
      if (!videos.length || random() < (committed ? 0.4 : 0.12)) {
        add(day, 14, 'forum', { kind: random() < 0.6 ? 'reply' : 'vote' });
      }
    }
    if (attemptsInitial && !sparse && day === windowStart + 1) {
      add(day, 16, 'assessment', {
        kind: 'initial', score: initialScore, passed: null, versionId: pair.initial_id,
        legacyComparison: pair.initial_digest,
      });
    }
    if (attemptsFinal && !sparse && day === examDay) {
      add(day, 17, 'assessment', {
        kind: 'final', score: finalScore, passed: finalScore >= pair.pass_percent, versionId: pair.final_id,
        legacyComparison: pair.final_digest,
      });
    }
  }
  return rows;
}
