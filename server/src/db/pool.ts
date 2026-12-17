import mysql from 'mysql2/promise';
import { connectionOptions } from './config.js';

export const pool = mysql.createPool({
  ...connectionOptions(),
  database: process.env.DB_NAME ?? 'nqt_prepverse',
  waitForConnections: true,
  connectionLimit: 10,
  multipleStatements: false,
});
