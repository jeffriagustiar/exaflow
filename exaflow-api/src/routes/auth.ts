import { Hono } from 'hono';
import { z } from 'zod';
import { signAccessToken } from '../lib/jwt';
import { verifyFirebaseIdToken } from '../lib/firebase';
import { sql } from '../db/client';
import { createEnv } from '../env';

const app = new Hono();
const env = createEnv();

const FirebaseLoginSchema = z.object({
  id_token: z.string().min(1, 'id_token wajib diisi.'),
});

app.post('/firebase', async (c) => {
  const body = await c.req.json();
  const parsed = FirebaseLoginSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      { error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message ?? 'Data tidak valid.' } },
      422
    );
  }

  try {
    const firebasePayload = await verifyFirebaseIdToken(parsed.data.id_token);

    const uid = (firebasePayload.sub as string) ?? '';
    const email = (firebasePayload.email as string) ?? '';
    const name = ((firebasePayload.name as string) ?? email.split('@')[0]) || 'Pengguna';

    // Cari user existing berdasarkan firebase_uid atau email
    let existing = await sql`
      SELECT id, uuid, name, email, role, sekolah_id, profile_completed
      FROM users
      WHERE firebase_uid = ${uid} OR email = ${email}
      LIMIT 1
    `;

    let userId: number;
    let userRole: string;
    let sekolahId: string | null = null;
    let profileCompleted: boolean = false;

    if (existing.length > 0) {
      const u = existing[0];
      userId = Number(u.id);
      userRole = u.role as string;
      sekolahId = u.sekolah_id ?? null;
      profileCompleted = Boolean(u.profile_completed);
    } else {
      // Buat user baru
      const crypto = await import('crypto');
      const newUuid = crypto.randomUUID();
      const inserted = await sql`
        INSERT INTO users (uuid, name, email, firebase_uid, role, profile_completed)
        VALUES (${newUuid}, ${name}, ${email}, ${uid}, 'teacher', false)
        RETURNING id, role, sekolah_id, profile_completed
      `;
      userId = Number(inserted[0].id);
      userRole = inserted[0].role as string;
      sekolahId = inserted[0].sekolah_id ?? null;
      profileCompleted = Boolean(inserted[0].profile_completed);
    }

    // Buat access token (JWT, 15 menit)
    const crypto = await import('crypto');
    const jti = crypto.randomUUID();
    const accessToken = await signAccessToken({
      sub: String(userId),
      sekolah_id: sekolahId,
      role: userRole,
      name,
      email,
      jti,
    });

    // Buat refresh token (opaque, 30 hari)
    const refreshToken = crypto.randomBytes(64).toString('base64url');
    const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    // Simpan refresh token hash ke database
    await sql`
      INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
      VALUES (${userId}, ${refreshTokenHash}, ${expiresAt})
    `;

    return c.json({
      data: {
        access_token: accessToken,
        refresh_token: refreshToken,
        token_type: 'Bearer',
        expires_in: 900,
        requires_profile_completion: !profileCompleted,
        user: {
          id: userId,
          name,
          email,
          role: userRole,
          sekolah_id: sekolahId,
          profile_completed: profileCompleted,
        },
      },
    });
  } catch (err) {
    console.error('❌ Auth firebase error:', err);
    return c.json(
      { error: { code: 'UNAUTHORIZED', message: 'Firebase ID token tidak valid.' } },
      401
    );
  }
});

export default app;
