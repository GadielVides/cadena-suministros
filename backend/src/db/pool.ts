import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: {
    rejectUnauthorized: false
  }
});

pool.on('connect', (client) => {
  console.log('✅ Conectado a PostgreSQL');
  client.query("SET timezone TO 'America/El_Salvador';").catch(err => {
    console.error('❌ Error setting timezone:', err);
  });
});

pool.on('error', (err) => {
  console.error('❌ Error en el pool de PostgreSQL:', err);
});

export default pool;