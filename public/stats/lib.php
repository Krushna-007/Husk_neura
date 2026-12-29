<?php
/* Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
   No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura */
/** Shared by the collector and the statistics page. The data lives beside the site, never inside it. */
declare(strict_types=1);

date_default_timezone_set('Asia/Kolkata');

/** A visit ends after this long without a sign of life. */
const VISIT_GAP = 1800;
/** Pages report every 15 seconds, so a later report means someone is still there. */
const LIVE_WINDOW = 45;

function data_dir(): string
{
    $dir = getenv('NEURA_DATA') ?: dirname(__DIR__, 2) . '/neura-data';
    if (!is_dir($dir)) {
        mkdir($dir, 0700, true);
    }
    return $dir;
}

function db(): PDO
{
    static $db = null;
    if ($db !== null) {
        return $db;
    }
    $file = data_dir() . '/visits.sqlite';
    $db = new PDO("sqlite:$file", null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $db->exec('PRAGMA busy_timeout = 3000; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL');
    $db->exec(<<<'SQL'
        CREATE TABLE IF NOT EXISTS visits (
            id INTEGER PRIMARY KEY, visitor TEXT NOT NULL, at INTEGER NOT NULL, last INTEGER NOT NULL,
            seconds INTEGER NOT NULL DEFAULT 0, views INTEGER NOT NULL DEFAULT 0, entry TEXT NOT NULL,
            source TEXT NOT NULL, campaign TEXT NOT NULL, country TEXT NOT NULL, language TEXT NOT NULL,
            device TEXT NOT NULL, browser TEXT NOT NULL, os TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS visits_at ON visits (at);
        CREATE INDEX IF NOT EXISTS visits_visitor ON visits (visitor, last);
        CREATE TABLE IF NOT EXISTS views (
            key TEXT PRIMARY KEY, visit INTEGER NOT NULL, page TEXT NOT NULL,
            at INTEGER NOT NULL, last INTEGER NOT NULL, seconds INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS views_visit ON views (visit);
        CREATE INDEX IF NOT EXISTS views_last ON views (last);
        CREATE TABLE IF NOT EXISTS actions (
            visit INTEGER NOT NULL, at INTEGER NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS actions_visit ON actions (visit);
        CREATE TABLE IF NOT EXISTS salts (day TEXT PRIMARY KEY, salt TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS limits (name TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL);
    SQL);
    return $db;
}

function query(string $sql, array $values = []): PDOStatement
{
    $statement = db()->prepare($sql);
    $statement->execute($values);
    return $statement;
}

/**
 * A code for an address that cannot be turned back or followed to another day:
 * the secret in it is thrown away every night.
 */
function day_code(string $text): string
{
    static $salt = null;
    if ($salt === null) {
        $today = date('Y-m-d');
        $salt = query('SELECT salt FROM salts WHERE day = ?', [$today])->fetchColumn();
        if ($salt === false) {
            query('DELETE FROM salts');
            query('INSERT OR IGNORE INTO salts VALUES (?, ?)', [$today, bin2hex(random_bytes(32))]);
            $salt = query('SELECT salt FROM salts WHERE day = ?', [$today])->fetchColumn();
        }
    }
    return substr(hash_hmac('sha256', $text, $salt), 0, 24);
}

/** Whether this address may do something again. Counts the try. */
function allow(string $what, int $most, int $seconds): bool
{
    $now = time();
    $name = $what . ':' . day_code('limit ' . ($_SERVER['REMOTE_ADDR'] ?? ''));
    if (random_int(1, 50) === 1) {
        query('DELETE FROM limits WHERE until < ?', [$now]);
    }
    query(
        'INSERT INTO limits VALUES (:name, 1, :until) ON CONFLICT (name) DO UPDATE SET
            count = CASE WHEN until < :now THEN 1 ELSE count + 1 END,
            until = CASE WHEN until < :now THEN :until ELSE until END',
        ['name' => $name, 'until' => $now + $seconds, 'now' => $now]
    );
    return (int) query('SELECT count FROM limits WHERE name = ?', [$name])->fetchColumn() <= $most;
}
