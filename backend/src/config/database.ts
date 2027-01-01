import { Pool } from 'pg';

// dotenv is loaded once in env.ts which is imported before this module
function createPool(): Pool {
  const user = process.env.DB_USER;
  const host = process.env.DB_HOST;
  const database = process.env.DB_NAME;
  const port = Number(process.env.DB_PORT) || 6543;
  // Supabase requires SSL but uses a self-signed cert on the pooler — rejectUnauthorized must be false
  const ssl = process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false;

  if (!user || !host || !database) {
    throw new Error('Missing required database environment variables (DB_USER, DB_HOST, DB_NAME)');
  }

  return new Pool({
    host, port, database, user,
    password: process.env.DB_PASSWORD,
    ssl,
    max: 5,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 15000,
  });
}

const pool = createPool();

// Supabase transaction pooler drops idle connections — prevent unhandled errors
pool.on('error', (err) => {
  console.warn('[DB] Pool client error (connection dropped):', err.message);
});

export const checkDatabaseConnection = async (): Promise<boolean> => {
  let client;
  try {
    client = await pool.connect();
    const res = await client.query('SELECT NOW() as now');
    console.log(`[DB] Connected — server time: ${res.rows[0].now}`);
    return true;
  } catch (err: any) {
    console.error(`[DB] Connection failed: ${err.code ?? err.message}`);
    return false;
  } finally {
    client?.release();
  }
};

export default pool;
