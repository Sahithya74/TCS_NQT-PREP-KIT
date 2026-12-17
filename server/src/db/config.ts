import 'dotenv/config';
import fs from 'node:fs';
import type { ConnectionOptions } from 'mysql2';

/**
 * Connection settings shared by the pool and the migrator.
 * Set DB_SSL=true for hosted databases (verifies the server certificate);
 * DB_SSL_CA can point at a PEM file when the provider uses its own CA.
 */
export function connectionOptions(): ConnectionOptions {
  const ssl = process.env.DB_SSL === 'true'
    ? {
        rejectUnauthorized: true,
        minVersion: 'TLSv1.2',
        ...(process.env.DB_SSL_CA ? { ca: fs.readFileSync(process.env.DB_SSL_CA, 'utf8') } : {}),
      }
    : undefined;
  return {
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    ...(ssl ? { ssl } : {}),
  };
}
