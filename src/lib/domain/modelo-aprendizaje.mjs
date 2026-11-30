import { createHash } from 'node:crypto';

export const dayMilliseconds = 86_400_000;
export const measurementWindowDays = 14;
export const historyDays = 56;
export const featureNames = [
  'learningDays', 'visits', 'playbackSeconds', 'visibleSeconds',
  'answerCount', 'answerAccuracy', 'forumActions', 'initialScore',
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mean = (values) => values.reduce((total, value) => total + value, 0) / values.length;
const dayOf = (milliseconds) => Math.floor(milliseconds / dayMilliseconds);
const isScore = (value) => Number.isFinite(value) && value >= 0 && value <= 100;

// Keep the pilot's two assessment windows independent by learner and by time.
export function isValidationSubject(subjectId) {
  return createHash('sha256').update(String(subjectId)).digest()[0] < 64;
}

export function groupLearningEvents(rows) {
  const groups = new Map();
  for (const row of rows) {
    const time = new Date(row.occurred_at).getTime();
    if (!Number.isFinite(time)) continue;
    if (!groups.has(row.subject_id)) groups.set(row.subject_id, []);
    groups.get(row.subject_id).push({ time, kind: row.kind, payload: row.payload, origin: row.origin });
  }
  for (const group of groups.values()) group.sort((a, b) => a.time - b.time);
  return groups;
}

function isLearningActivity(event) {
  return event.kind === 'question_answer' || event.kind === 'forum' || event.kind === 'assessment'
    || (event.kind === 'playback' && event.payload?.intervals?.length > 0);
}

function coverageSeconds(batches) {
  const videos = new Map();
  for (const { payload } of batches) {
    if (!payload || typeof payload.videoId !== 'string' || !Array.isArray(payload.intervals)) continue;
    const intervals = videos.get(payload.videoId) ?? [];
    for (const interval of payload.intervals) {
      if (Array.isArray(interval) && interval.length === 2 && interval.every(Number.isFinite)
        && interval[0] >= 0 && interval[1] > interval[0]) intervals.push(interval);
    }
    videos.set(payload.videoId, intervals);
  }
  let total = 0;
  for (const intervals of videos.values()) {
    let covered = 0;
    for (const [start, end] of intervals.sort((a, b) => a[0] - b[0])) {
      total += Math.max(0, end - Math.max(start, covered));
      covered = Math.max(covered, end);
    }
  }
  return videos.size ? total : null;
}

const isInitial = (event) => event.kind === 'assessment' && event.payload?.kind === 'initial'
  && isScore(event.payload.score);
const isFinal = (event) => event.kind === 'assessment' && event.payload?.kind === 'final'
  && isScore(event.payload.score) && typeof event.payload.passed === 'boolean';

export function featuresBefore(events, cutoff) {
  const start = cutoff - measurementWindowDays * dayMilliseconds;
  const previous = events.filter(({ time }) => time >= start && time < cutoff);
  const meaningful = previous.filter(isLearningActivity);
  const recordedDays = new Set(meaningful.map(({ time }) => dayOf(time))).size;
  const visits = previous.filter(({ kind }) => kind === 'visit');
  const playback = previous.filter(({ kind }) => kind === 'playback');
  const minutes = playback.map(({ payload }) => payload?.visibleSeconds)
    .filter((seconds) => Number.isFinite(seconds) && seconds >= 0);
  const answers = previous.filter(({ kind, payload }) => kind === 'question_answer'
    && typeof payload?.correct === 'boolean');
  const forum = previous.filter(({ kind }) => kind === 'forum');
  const initial = events.findLast((event) => event.time < cutoff && isInitial(event));
  const features = [
    recordedDays || null,
    visits.length || null,
    coverageSeconds(playback),
    minutes.length ? minutes.reduce((total, seconds) => total + seconds, 0) : null,
    answers.length || null,
    answers.length ? answers.filter(({ payload }) => payload.correct).length / answers.length : null,
    forum.length || null,
    initial?.payload.score ?? null,
  ];
  return { features, enough: recordedDays >= 2, initial };
}

function comparable(initial, final, comparisons) {
  if (initial.origin !== final.origin) return false;
  const left = initial.payload;
  const right = final.payload;
  return comparisons.has(JSON.stringify([left.versionId, right.versionId]))
    || (typeof left.legacyComparison === 'string' && left.legacyComparison === right.legacyComparison);
}

function rowsForOutcome(groups, asOf, comparisons) {
  const continuity = { train: [], validation: [] };
  const success = { train: [], validation: [] };
  const improvements = [];
  for (const [subjectId, events] of groups) {
    const set = isValidationSubject(subjectId) ? 'validation' : 'train';
    const cutoff = asOf - (set === 'train' ? 35 : 14) * dayMilliseconds;
    const { features, enough, initial } = featuresBefore(events, cutoff);
    if (!enough) continue;
    const future = events.filter(({ time }) => time >= cutoff && time < cutoff + 14 * dayMilliseconds);
    const activeDays = new Set(future.filter((event) => event.time < cutoff + 7 * dayMilliseconds
      && isLearningActivity(event)).map(({ time }) => dayOf(time))).size;
    continuity[set].push({ features, outcome: Number(activeDays >= 2) });

    const finals = future.filter(isFinal);
    if (!finals.length || events.some((event) => event.time < cutoff && isFinal(event))) continue;
    success[set].push({ features, outcome: Number(finals.some(({ payload }) => payload.passed)) });
    const final = initial && finals.find((event) => comparable(initial, event, comparisons));
    if (final) improvements.push({ features, value: final.payload.score - initial.payload.score });
  }
  return { continuity, success, improvements };
}

function scaledFeatures(features, fit) {
  return features.map((value, index) => value === null ? 0
    : clamp((value - fit.mean[index]) / fit.scale[index], -4, 4));
}

function logistic(linear) {
  return 1 / (1 + Math.exp(-clamp(linear, -25, 25)));
}

export function infer(model, features) {
  const normalized = scaledFeatures(features, model);
  return logistic(model.intercept + normalized.reduce((sum, value, index) => sum + value * model.weights[index], 0));
}

function fitRegression(rows) {
  const columns = featureNames.map((_, index) => rows.map(({ features }) => features[index])
    .filter((value) => value !== null));
  const averages = columns.map((values) => values.length ? mean(values) : 0);
  const scale = columns.map((values, index) => values.length ? Math.max(0.001,
    Math.sqrt(mean(values.map((value) => (value - averages[index]) ** 2)))) : 1);
  const weights = Array(featureNames.length).fill(0);
  const baseRate = mean(rows.map(({ outcome }) => outcome));
  let intercept = Math.log(baseRate / (1 - baseRate));
  const samples = rows.map(({ features, outcome }) => ({
    values: scaledFeatures(features, { mean: averages, scale }),
    outcome,
  }));

  for (let iteration = 0; iteration < 280; iteration += 1) {
    let interceptGradient = 0;
    const gradient = Array(weights.length).fill(0);
    for (const { values, outcome } of samples) {
      const residual = logistic(intercept + values.reduce((sum, value, index) => sum + value * weights[index], 0)) - outcome;
      interceptGradient += residual;
      values.forEach((value, index) => { gradient[index] += residual * value; });
    }
    intercept -= 0.12 * interceptGradient / samples.length;
    weights.forEach((weight, index) => { weights[index] -= 0.12 * (gradient[index] / samples.length + 0.08 * weight); });
  }
  return { intercept, weights, mean: averages, scale, baseRate };
}

function fitTarget({ train, validation }) {
  const trainingPositives = train.reduce((sum, { outcome }) => sum + outcome, 0);
  const validationPositives = validation.reduce((sum, { outcome }) => sum + outcome, 0);
  const total = train.length + validation.length;
  const positives = trainingPositives + validationPositives;
  const statistics = { training: train.length, validation: validation.length, positives, negatives: total - positives };
  if (total < 40 || positives < 10 || total - positives < 10 || train.length < 26 || validation.length < 8
    || trainingPositives < 6 || train.length - trainingPositives < 6
    || validationPositives < 2 || validation.length - validationPositives < 2) {
    return { artifact: null, statistics: { ...statistics, state: 'insufficient' } };
  }
  const artifact = fitRegression(train);
  const brier = mean(validation.map(({ features, outcome }) => (infer(artifact, features) - outcome) ** 2));
  const baseline = mean(validation.map(({ outcome }) => (artifact.baseRate - outcome) ** 2));
  const state = brier < baseline ? 'validated' : 'baseline';
  const confidence = validation.length >= 20 && brier <= baseline * 0.8 ? 'moderada' : 'baja';
  return {
    artifact: state === 'validated' ? { ...artifact, confidence } : null,
    statistics: { ...statistics, state, brier, baseline },
  };
}

function associations(improvements) {
  return featureNames.flatMap((name, index) => {
    const samples = improvements.filter(({ features }) => features[index] !== null)
      .map(({ features, value }) => [features[index], value]);
    if (samples.length < 10) return [];
    const averageFeature = mean(samples.map(([feature]) => feature));
    const averageGain = mean(samples.map(([, gain]) => gain));
    const featureVariance = mean(samples.map(([feature]) => (feature - averageFeature) ** 2));
    const gainVariance = mean(samples.map(([, gain]) => (gain - averageGain) ** 2));
    if (featureVariance === 0 || gainVariance === 0) return [];
    const covariance = mean(samples.map(([feature, gain]) => (feature - averageFeature) * (gain - averageGain)));
    return [{ feature: name, n: samples.length, correlation: covariance / Math.sqrt(featureVariance * gainVariance) }];
  });
}

export function fitCourseLearningModel(groups, asOf, comparisons = new Set()) {
  const domains = rowsForOutcome(groups, asOf, comparisons);
  const continuity = fitTarget(domains.continuity);
  const success = fitTarget(domains.success);
  return {
    artifact: { algorithm: 'regularized-logistic-v1', continuity: continuity.artifact, success: success.artifact },
    statistics: {
      continuity: continuity.statistics,
      success: success.statistics,
      comparable: domains.improvements.length,
      associations: associations(domains.improvements),
    },
  };
}
