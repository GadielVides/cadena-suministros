import pool from './pool';

async function migrate() {
  try {
    console.log('Starting tracking table migration...');
    
    // Check if column already exists
    const { rows: colCheck } = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'tracking' AND column_name = 'codigo_viaje';
    `);

    if (colCheck.length === 0) {
      console.log('Adding column "codigo_viaje" to "tracking" table...');
      await pool.query(`
        ALTER TABLE tracking ADD COLUMN codigo_viaje VARCHAR(50);
      `);

      console.log('Migrating existing tracking entries with sequential codes...');
      await pool.query(`
        WITH ranked_pedidos AS (
          SELECT DISTINCT id_pedido, ROW_NUMBER() OVER (ORDER BY id_pedido) as row_num
          FROM tracking
        )
        UPDATE tracking t
        SET codigo_viaje = 'SLV-2026-' || LPAD(rp.row_num::text, 4, '0')
        FROM ranked_pedidos rp
        WHERE t.id_pedido = rp.id_pedido;
      `);

      console.log('Setting "codigo_viaje" as NOT NULL...');
      await pool.query(`
        ALTER TABLE tracking ALTER COLUMN codigo_viaje SET NOT NULL;
      `);
      
      console.log('✅ Migration successful!');
    } else {
      console.log('ℹ️ Column "codigo_viaje" already exists, skipping.');
    }
  } catch (err) {
    console.error('❌ Migration failed:', err);
  } finally {
    await pool.end();
  }
}

migrate();
