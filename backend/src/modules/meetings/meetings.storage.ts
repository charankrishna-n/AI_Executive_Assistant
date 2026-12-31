// Supabase Storage via REST API — no extra SDK needed

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw Object.assign(
    new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for audio storage'),
    { statusCode: 503 }
  );
  return { url, key };
}

const BUCKET = 'meeting-audio';

export async function uploadAudio(
  userId: string,
  meetingId: string,
  buffer: Buffer,
  mimeType: string,
  ext: string
): Promise<string> {
  const { url, key } = getSupabaseConfig();
  const path = `${userId}/${meetingId}.${ext}`;

  const res = await fetch(
    `${url}/storage/v1/object/${BUCKET}/${path}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': mimeType,
        'x-upsert': 'true',
      },
      body: buffer,
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Audio upload failed: ${err}`);
  }

  return path;
}

export async function getAudioSignedUrl(storagePath: string): Promise<string> {
  const { url, key } = getSupabaseConfig();

  const res = await fetch(
    `${url}/storage/v1/object/sign/${BUCKET}/${storagePath}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn: 3600 }),
    }
  );

  if (!res.ok) throw new Error('Failed to generate audio URL');
  const data = await res.json() as { signedURL?: string; signedUrl?: string };
  const signed = data.signedURL ?? data.signedUrl;
  if (!signed) throw new Error('Supabase did not return a signed URL');
  return signed.startsWith('http') ? signed : `${url}/storage/v1${signed}`;
}

export async function deleteAudio(storagePath: string): Promise<void> {
  const { url, key } = getSupabaseConfig();
  await fetch(
    `${url}/storage/v1/object/${BUCKET}/${storagePath}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${key}` },
    }
  );
}
