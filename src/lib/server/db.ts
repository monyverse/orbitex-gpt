
import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const DB_PATH = path.join(process.cwd(), "data", "orbitex.db");
const JWT_SECRET = process.env.ORBITEX_JWT_SECRET || "dev_secret_change_me";
const ACCESS_EXPIRES = "15m";
const REFRESH_EXPIRES_SECONDS = 60 * 60 * 24 * 7; // 7 days

if (!fs.existsSync(path.dirname(DB_PATH))) fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE,
  password TEXT,
  twofa_secret TEXT,
  twofa_temp TEXT,
  email_confirmed INTEGER DEFAULT 0,
  created_at INTEGER DEFAULT (strftime('%s','now'))
);

CREATE TABLE IF NOT EXISTS api_keys (
  id TEXT PRIMARY KEY,
  user_email TEXT,
  label TEXT,
  key TEXT,
  created_at INTEGER DEFAULT (strftime('%s','now'))
);

CREATE TABLE IF NOT EXISTS balances (
  user_email TEXT,
  asset TEXT,
  amount REAL,
  PRIMARY KEY (user_email, asset)
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  user_email TEXT,
  type TEXT,
  asset TEXT,
  amount REAL,
  ts INTEGER
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_email TEXT,
  refresh_token TEXT,
  created_at INTEGER DEFAULT (strftime('%s','now')),
  expires_at INTEGER
);

CREATE TABLE IF NOT EXISTS pw_resets (
  id TEXT PRIMARY KEY,
  user_email TEXT,
  token TEXT,
  expires_at INTEGER
);

CREATE TABLE IF NOT EXISTS email_confirms (
  id TEXT PRIMARY KEY,
  user_email TEXT,
  token TEXT,
  expires_at INTEGER
);
`);

// helpers

export function hashPassword(pw: string) {
  return bcrypt.hashSync(pw, 10);
}
export function verifyPassword(pw: string, hash: string) {
  if (!hash) return false;
  return bcrypt.compareSync(pw, hash);
}

export function createUser(email: string, password: string) {
  const hash = hashPassword(password);
  const stmt = db.prepare('INSERT INTO users (email,password) VALUES (?,?)');
  stmt.run(email, hash);
  return getUserByEmail(email);
}
export function getUserByEmail(email: string) {
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email);
}
export function setTwoFATemp(email: string, base32: string) {
  db.prepare('UPDATE users SET twofa_temp = ? WHERE email = ?').run(base32, email);
}
export function enableTwoFA(email: string, secret: string) {
  db.prepare('UPDATE users SET twofa_secret = ?, twofa_temp = NULL WHERE email = ?').run(secret, email);
}
export function setEmailConfirmed(email: string) {
  db.prepare('UPDATE users SET email_confirmed = 1 WHERE email = ?').run(email);
}
export function createApiKey(id: string, email: string, label: string, key: string) {
  db.prepare('INSERT INTO api_keys (id, user_email, label, key) VALUES (?,?,?,?)').run(id, email, label, key);
  return db.prepare('SELECT * FROM api_keys WHERE id = ?').get(id);
}
export function listApiKeys(email: string) {
  return db.prepare('SELECT id,label,key,created_at FROM api_keys WHERE user_email = ? ORDER BY created_at DESC').all(email);
}
export function revokeApiKey(id: string, email: string) {
  return db.prepare('DELETE FROM api_keys WHERE id = ? AND user_email = ?').run(id, email);
}

export function getBalances(email: string) {
  const rows: any[] = db.prepare('SELECT asset, amount FROM balances WHERE user_email = ?').all(email) as any[];
  const out: any = {};
  rows.forEach((r: any) => (out[r.asset] = r.amount));
  return out;
}
export function upsertBalance(email: string, asset: string, amount: number) {
  const cur = db.prepare('SELECT amount FROM balances WHERE user_email = ? AND asset = ?').get(email, asset);
  if (cur) {
    db.prepare('UPDATE balances SET amount = ? WHERE user_email = ? AND asset = ?').run(amount, email, asset);
  } else {
    db.prepare('INSERT INTO balances (user_email, asset, amount) VALUES (?,?,?)').run(email, asset, amount);
  }
}
export function addTransaction(id:string, email:string, type:string, asset:string, amount:number) {
  db.prepare('INSERT INTO transactions (id, user_email, type, asset, amount, ts) VALUES (?,?,?,?,?,?)').run(id, email, type, asset, amount, Math.floor(Date.now()/1000));
}
export function listTransactions(email:string) {
  return db.prepare('SELECT * FROM transactions WHERE user_email = ? ORDER BY ts DESC').all(email);
}

// sessions & tokens
export function signToken(payload:any, opts?:any) {
  return jwt.sign(payload, process.env.ORBITEX_JWT_SECRET || 'dev_secret_change_me', opts || { expiresIn: ACCESS_EXPIRES });
}
export function verifyToken(token:string) {
  try { return jwt.verify(token, process.env.ORBITEX_JWT_SECRET || 'dev_secret_change_me'); } catch(e) { return null; }
}
export function createRefreshSession(id:string, email:string) {
  const now = Math.floor(Date.now()/1000);
  const expires = now + REFRESH_EXPIRES_SECONDS;
  db.prepare('INSERT INTO sessions (id, user_email, refresh_token, created_at, expires_at) VALUES (?,?,?,?,?)').run(id, email, id, now, expires);
  return { id, email, expires_at: expires };
}
export function consumeRefreshSession(id:string) {
  const s = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id);
  if (!s) return null;
  db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
  return s;
}

// password reset and email confirm tokens
export function savePwReset(id:string, email:string, token:string, expires:number) {
  db.prepare('INSERT INTO pw_resets (id, user_email, token, expires_at) VALUES (?,?,?,?)').run(id,email,token,expires);
}
export function consumePwReset(token:string) {
  const row = db.prepare('SELECT * FROM pw_resets WHERE token = ?').get(token);
  if (!row) return null;
  db.prepare('DELETE FROM pw_resets WHERE token = ?').run(token);
  return row;
}
export function saveEmailConfirm(id:string,email:string,token:string,expires:number) {
  db.prepare('INSERT INTO email_confirms (id, user_email, token, expires_at) VALUES (?,?,?,?)').run(id,email,token,expires);
}
export function consumeEmailConfirm(token:string) {
  const row = db.prepare('SELECT * FROM email_confirms WHERE token = ?').get(token);
  if (!row) return null;
  db.prepare('DELETE FROM email_confirms WHERE token = ?').run(token);
  return row;
}
