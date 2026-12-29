<?php
/* Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
   No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura */
/** Takes the messages of src/lib/visits.ts. Answers nothing, whatever happens. */
declare(strict_types=1);

require __DIR__ . '/lib.php';

const PAGES = '~^/(playground|digits(/[1-9]\d?)?|courses(/[a-z0-9-]{1,60})?)?$~';
const ACTIONS = [
    'opened template', 'copied code', 'downloaded code', 'exported network',
    'copied share link', 'answered digits question', 'finished course task',
];
const BOTS = '~bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|scrapy|facebookexternalhit|whatsapp|telegram~i';
const SOURCES = [
    'google' => 'Google', 'bing' => 'Bing', 'duckduckgo' => 'DuckDuckGo', 'yahoo' => 'Yahoo', 'ecosia' => 'Ecosia',
    'linkedin' => 'LinkedIn', 'lnkd' => 'LinkedIn', 't.co' => 'X', 'twitter' => 'X', 'x.com' => 'X',
    'reddit' => 'Reddit', 'ycombinator' => 'Hacker News', 'github' => 'GitHub', 'youtube' => 'YouTube',
    'facebook' => 'Facebook', 'instagram' => 'Instagram', 'whatsapp' => 'WhatsApp', 'telegram' => 'Telegram',
    'producthunt' => 'Product Hunt', 'chatgpt' => 'ChatGPT', 'openai' => 'ChatGPT', 'claude.ai' => 'Claude',
    'perplexity' => 'Perplexity', 'gemini' => 'Gemini', 'dev.to' => 'DEV', 'medium' => 'Medium',
];

/** A short piece of plain text, or nothing. */
function text(mixed $value, int $most = 60): string
{
    $clean = is_string($value) ? preg_replace('~[^\p{L}\p{N} ._+/@-]~u', '', $value) : '';
    return mb_substr(trim((string) $clean), 0, $most);
}

function source_of(string $from, string $named): string
{
    $name = mb_strtolower($named);
    $host = '';
    if ($name === '') {
        $host = strtolower((string) parse_url($from, PHP_URL_HOST));
        $own = strtolower((string) parse_url('http://' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST));
        $name = $host === $own ? '' : (string) preg_replace('~^(www|m|l|lm|out|old)\.~', '', $host);
    }
    foreach (SOURCES as $part => $title) {
        // Whole words only, so "notgithub.io" stays itself.
        if (preg_match('~(^|\.)' . preg_quote($part, '~') . '(\.|$)~', $name)) {
            return $title;
        }
    }
    return $name === '' ? 'Direct' : text($named !== '' ? $named : $name);
}

/** @return array{device: string, browser: string, os: string} */
function machine(string $agent, int $width, bool $touch): array
{
    $first = function (array $names) use ($agent): string {
        foreach ($names as $pattern => $name) {
            if (preg_match("~$pattern~", $agent)) {
                return $name;
            }
        }
        return 'Other';
    };
    $browser = $first([
        'Edg' => 'Edge', 'OPR|Opera' => 'Opera', 'SamsungBrowser' => 'Samsung Internet',
        'Firefox|FxiOS' => 'Firefox', 'Chrome|CriOS' => 'Chrome', 'Safari' => 'Safari',
    ]);
    $os = $first([
        'Windows' => 'Windows', 'iPhone|iPod' => 'iOS', 'iPad' => 'iPadOS', 'Android' => 'Android',
        'CrOS' => 'ChromeOS', 'Macintosh' => 'macOS', 'Linux' => 'Linux',
    ]);
    // An iPad says it is a Mac. No Mac has a touch screen.
    if ($os === 'macOS' && $touch) {
        $os = 'iPadOS';
    }
    $device = match (true) {
        $os === 'iPadOS', $os === 'Android' && !str_contains($agent, 'Mobile') => 'Tablet',
        $os === 'iOS', $os === 'Android' => 'Phone',
        default => $width > 0 && $width < 600 ? 'Phone' : 'Computer',
    };
    return ['device' => $device, 'browser' => $browser, 'os' => $os];
}

function country_of(string $zone): string
{
    $zones = json_decode((string) file_get_contents(__DIR__ . '/timezones.json'), true)['zones'];
    return $zones[$zone] ?? '';
}

function save_view(array $message, string $key, string $agent): void
{
    $page = $message['page'] ?? '';
    if (!is_string($page) || !preg_match(PAGES, $page)) {
        return;
    }
    $now = time();
    $visitor = day_code(($_SERVER['REMOTE_ADDR'] ?? '') . "\n" . $agent);
    db()->exec('BEGIN IMMEDIATE');
    $visit = query(
        'SELECT id FROM visits WHERE visitor = ? AND last > ? ORDER BY last DESC LIMIT 1',
        [$visitor, $now - VISIT_GAP]
    )->fetchColumn();
    if ($visit === false) {
        $from = is_string($message['from'] ?? null) ? $message['from'] : '';
        query(
            'INSERT INTO visits (visitor, at, last, entry, source, campaign, country, language, device, browser, os)
             VALUES (:visitor, :now, :now, :entry, :source, :campaign, :country, :language, :device, :browser, :os)',
            [
                'visitor' => $visitor,
                'now' => $now,
                'entry' => $page,
                'source' => source_of($from, text($message['source'] ?? '')),
                'campaign' => text($message['campaign'] ?? ''),
                'country' => country_of(text($message['zone'] ?? '')),
                'language' => strtolower(strtok(text($message['language'] ?? '', 12), '-') ?: ''),
            ] + machine($agent, (int) ($message['width'] ?? 0), ($message['touch'] ?? false) === true)
        );
        $visit = db()->lastInsertId();
    }
    $added = query('INSERT OR IGNORE INTO views (key, visit, page, at, last) VALUES (?, ?, ?, ?, ?)', [$key, $visit, $page, $now, $now]);
    if ($added->rowCount() === 1) {
        query('UPDATE visits SET views = views + 1, last = ? WHERE id = ?', [$now, $visit]);
    }
    db()->exec('COMMIT');
}

function save_time(array $message, string $key): void
{
    $now = time();
    $view = query('SELECT visit, at, seconds FROM views WHERE key = ?', [$key])->fetch();
    if ($view === false) {
        return;
    }
    // Nobody can have been here longer than since the page opened.
    $seconds = min((int) ($message['seconds'] ?? 0), $now - $view['at'] + 2);
    $more = max(0, $seconds - $view['seconds']);
    query('UPDATE views SET seconds = seconds + ?, last = ? WHERE key = ?', [$more, $now, $key]);
    query('UPDATE visits SET seconds = seconds + ?, last = ? WHERE id = ?', [$more, $now, $view['visit']]);
}

function save_action(array $message, string $key): void
{
    $visit = query('SELECT visit FROM views WHERE key = ?', [$key])->fetchColumn();
    if ($visit === false || !in_array($message['action'] ?? null, ACTIONS, true)) {
        return;
    }
    query('INSERT INTO actions VALUES (?, ?, ?, ?)', [$visit, time(), $message['action'], text($message['detail'] ?? '')]);
}

http_response_code(204);
header('Cache-Control: no-store');

$agent = substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 400);
$isOurs = in_array($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin', ['same-origin', 'none'], true);
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !$isOurs || $agent === '' || preg_match(BOTS, $agent)) {
    exit;
}
$message = json_decode((string) file_get_contents('php://input', false, null, 0, 4000), true);
$key = is_array($message) ? ($message['key'] ?? null) : null;
if (!is_string($key) || !preg_match('~^[0-9a-f]{24}$~', $key)) {
    exit;
}

try {
    // A whole class can share one address, so this is generous.
    if (allow('hit', 1200, 60)) {
        match ($message['kind'] ?? null) {
            'view' => save_view($message, $key, $agent),
            'time' => save_time($message, $key),
            'action' => save_action($message, $key),
            default => null,
        };
    }
} catch (Throwable $error) {
    error_log('Neura visits: ' . $error->getMessage());
}
