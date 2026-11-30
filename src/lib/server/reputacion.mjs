const badgeBySource = new Map([
  ['video_question', 'video-first-correct'],
  ['forum_rating', 'forum-first-useful'],
]);

export async function setReputationSource(tx, { userId, kind, sourceId, points }) {
  if (points === 0) {
    await tx.query('DELETE FROM academy.reputation_sources WHERE kind = $1 AND source_id = $2', [kind, sourceId]);
    return;
  }
  await tx.query(
    `INSERT INTO academy.reputation_sources (kind, source_id, user_id, points)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (kind, source_id) DO UPDATE SET user_id = EXCLUDED.user_id, points = EXCLUDED.points
     WHERE (reputation_sources.user_id, reputation_sources.points) IS DISTINCT FROM (EXCLUDED.user_id, EXCLUDED.points)`,
    [kind, sourceId, userId, points],
  );
  const badge = badgeBySource.get(kind);
  if (badge) {
    await tx.query(
      'INSERT INTO academy.reputation_badges (user_id, badge) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [userId, badge],
    );
  }
}

export async function getReputation(tx, userId) {
  const { rows: [points] } = await tx.query(
    `SELECT coalesce(sum(points) FILTER (WHERE kind = 'video_question'), 0)::integer AS video,
            coalesce(sum(points) FILTER (WHERE kind IN ('forum_rating', 'forum_first_bonus')), 0)::integer AS forum
       FROM academy.reputation_sources WHERE user_id = $1`,
    [userId],
  );
  const { rows: badges } = await tx.query(
    'SELECT badge AS id, earned_at FROM academy.reputation_badges WHERE user_id = $1 ORDER BY earned_at, badge',
    [userId],
  );
  const total = points.video + points.forum;
  return {
    total,
    level: 1 + Math.floor(total / 10),
    ...points,
    badges: badges.map((row) => ({ id: row.id, earnedAt: new Date(row.earned_at).toISOString() })),
  };
}
