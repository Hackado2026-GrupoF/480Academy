import { demo } from '../fixtures/p0.mjs';
import { seedDemoAssessments } from './evaluaciones.mjs';

export const localSubject = (id) => 'local:' + id;

export async function seedDemo(db, { local = false, subjects = {} } = {}) {
  const configured = Object.keys(subjects);
  if ((local && configured.length > 0) || configured.some((id) => !demo.accounts.some((account) => account.id === id))) {
    throw new Error('La vinculación debe indicar cuentas sintéticas conocidas.');
  }
  await db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock(48002)');
    for (const account of demo.accounts) {
      const explicit = Object.hasOwn(subjects, account.id) ? subjects[account.id] : null;
      if (explicit !== null && (typeof explicit !== 'string' || !explicit.trim() || explicit.startsWith('local:'))) {
        throw new Error('La identidad externa explícita no es válida.');
      }
      const subject = local ? localSubject(account.id) : explicit;
      await tx.query(`
        INSERT INTO academy.users (id, auth_subject, email, name, role)
        VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING
      `, [account.id, subject, account.email, account.name, account.role]);
      if (subject !== null) {
        const { rows } = await tx.query(`
          UPDATE academy.users
          SET auth_subject = $2
          WHERE id = $1 AND email = $3 AND (auth_subject IS NULL OR auth_subject = $2)
          RETURNING id
        `, [account.id, subject, account.email]);
        if (rows.length !== 1) throw new Error('La cuenta sintética ya tiene una identidad diferente.');
      }
    }

    for (const row of demo.courses) {
      await tx.query(`
        INSERT INTO academy.courses (id,kind,title,summary,body,mode,created_at,published_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING
      `, [row.id, row.kind, row.title, row.summary, row.body, row.mode, row.createdAt, row.publishedAt]);
    }
    for (const row of demo.topics) {
      await tx.query(`
        INSERT INTO academy.topics (id,course_id,title,position,mode)
        VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING
      `, [row.id, row.courseId, row.title, row.position, row.mode]);
    }
    for (const row of demo.videos) {
      await tx.query(`
        INSERT INTO academy.videos
          (id,course_id,topic_id,title,position,src,source_url,mime,creator,width,height,duration_seconds,license,license_url)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) ON CONFLICT (id) DO NOTHING
      `, [row.id, row.courseId, row.topicId, row.title, row.position, row.src, row.sourceUrl, row.mime, row.creator,
        row.width, row.height, row.durationSeconds, row.license, row.licenseUrl]);
    }
    for (const row of demo.readGrants) {
      await tx.query(`
        INSERT INTO academy.read_grants (user_id,course_id,granted_at)
        VALUES ($1,$2,$3) ON CONFLICT DO NOTHING
      `, [row.userId, row.courseId, row.grantedAt]);
    }
    for (const row of demo.teachingAssignments) {
      await tx.query(`
        INSERT INTO academy.teaching_assignments (user_id,course_id)
        VALUES ($1,$2) ON CONFLICT DO NOTHING
      `, [row.userId, row.courseId]);
    }
    for (const row of demo.forumPosts) {
      await tx.query(`
        INSERT INTO academy.forum_posts (id,course_id,user_id,title,body,created_at)
        VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING
      `, [row.id, row.courseId, row.userId, row.title, row.body, row.createdAt]);
    }
    for (const row of demo.questions) {
      await tx.query(`
        INSERT INTO academy.questions (id,video_id,at_seconds,prompt,options,correct_option_id,feedback)
        VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7) ON CONFLICT (id) DO NOTHING
      `, [row.id, row.videoId, row.atSeconds, row.prompt, JSON.stringify(row.options), row.correctOptionId, row.feedback]);
    }

    // Seed the initial welcome relation for these fixture users only. A revoked
    // row survives a repeated seed, and other profiles retain their own state.
    for (const account of demo.accounts) {
      await tx.query(`
        INSERT INTO academy.read_grants (user_id, course_id)
        SELECT $1, id FROM academy.courses WHERE kind = 'welcome'
        ON CONFLICT DO NOTHING
      `, [account.id]);
    }
    const { rows: [assessmentSchema] } = await tx.query(
      "SELECT to_regclass('academy.assessment_versions') IS NOT NULL AS ready",
    );
    if (assessmentSchema.ready) await seedDemoAssessments(tx);
  });
}
