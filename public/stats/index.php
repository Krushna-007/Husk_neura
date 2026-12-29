<?php
/* Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
   No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura */
/** The owner's page: who came, from where, what they opened and for how long. */
declare(strict_types=1);

require __DIR__ . '/lib.php';

const RANGES = ['today' => 'Today', '7' => '7 days', '30' => '30 days', '90' => '90 days', 'all' => 'All time'];
const FILTERS = ['page' => 'Page', 'source' => 'Source', 'country' => 'Country', 'device' => 'Device', 'browser' => 'Browser', 'os' => 'System'];
const ROWS = 8;

$nonce = base64_encode(random_bytes(12));
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header("Content-Security-Policy: default-src 'none'; style-src 'nonce-$nonce'; style-src-attr 'unsafe-inline'; script-src 'nonce-$nonce'; font-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");

/* ------------------------------------------------------------- signing in */

$sessions = data_dir() . '/sessions';
if (!is_dir($sessions)) {
    mkdir($sessions, 0700);
}
session_save_path($sessions);
session_name('neura_stats');
ini_set('session.gc_maxlifetime', (string) (30 * 86400));
ini_set('session.use_strict_mode', '1');
$isSecure = ($_SERVER['HTTPS'] ?? '') === 'on' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
session_set_cookie_params(['lifetime' => 30 * 86400, 'path' => '/stats/', 'secure' => $isSecure, 'httponly' => true, 'samesite' => 'Strict']);
session_start();

$passwordFile = data_dir() . '/password';
$hash = is_file($passwordFile) ? trim((string) file_get_contents($passwordFile)) : '';
$problem = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (isset($_POST['leave'])) {
        $_SESSION = [];
        session_destroy();
    } elseif ($hash !== '' && isset($_POST['password'])) {
        if (!allow('sign in', 6, 900)) {
            $problem = 'Too many tries. Wait 15 minutes, then try again.';
        } elseif (is_string($_POST['password']) && password_verify($_POST['password'], $hash)) {
            session_regenerate_id(true);
            // Signed in with this password. A new password signs everyone out.
            $_SESSION['with'] = hash('sha256', $hash);
        } else {
            $problem = 'That is not the password.';
        }
    }
    if ($problem === '') {
        header('Location: ./', true, 303);
        exit;
    }
}
$isIn = $hash !== '' && hash_equals(hash('sha256', $hash), (string) ($_SESSION['with'] ?? ''));

/* ----------------------------------------------------------------- words */

function e(string $text): string
{
    return htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function countries(): array
{
    static $names = null;
    return $names ??= json_decode((string) file_get_contents(__DIR__ . '/timezones.json'), true)['names'];
}

function flag(string $code): string
{
    return preg_match('~^[A-Z]{2}$~', $code) ? mb_chr(127397 + ord($code[0])) . mb_chr(127397 + ord($code[1])) : '';
}

/** What a stored value is called on the page. */
function name_of(string $kind, string $value): string
{
    if ($kind === 'country') {
        return $value === '' ? 'Not known' : trim(flag($value) . ' ' . (countries()[$value] ?? $value));
    }
    if ($kind === 'page') {
        $part = basename($value);
        return match (true) {
            $value === '/' => 'Home',
            str_starts_with($value, '/digits/') => "Digits, step $part",
            str_starts_with($value, '/courses/') => 'Course, ' . str_replace('-', ' ', $part),
            $value === '/digits' => 'Digits',
            default => ucfirst($part),
        };
    }
    return $value === '' ? 'Not known' : $value;
}

function length(float $seconds): string
{
    $seconds = (int) round($seconds);
    if ($seconds < 60) {
        return "{$seconds}s";
    }
    return $seconds < 3600
        ? intdiv($seconds, 60) . 'm ' . ($seconds % 60) . 's'
        : intdiv($seconds, 3600) . 'h ' . intdiv($seconds % 3600, 60) . 'm';
}

/* --------------------------------------------------------------- numbers */

function live(): array
{
    return query(
        'SELECT page, COUNT(DISTINCT visit) AS people FROM views v WHERE last > ?
         AND at = (SELECT MAX(at) FROM views w WHERE w.visit = v.visit) GROUP BY page ORDER BY people DESC',
        [time() - LIVE_WINDOW]
    )->fetchAll();
}

if ($isIn && isset($_GET['live'])) {
    header('Content-Type: application/json');
    echo json_encode(array_map(fn ($row) => ['page' => name_of('page', $row['page']), 'people' => (int) $row['people']], live()));
    exit;
}

$range = array_key_exists((string) ($_GET['range'] ?? ''), RANGES) ? (string) $_GET['range'] : '7';
$chosen = [];
foreach (FILTERS as $kind => $_) {
    if (is_string($_GET[$kind] ?? null)) {
        $chosen[$kind] = $_GET[$kind];
    }
}

/** This page with other choices. A null takes a choice away. */
function link_to(array $changes): string
{
    global $range, $chosen;
    $query = array_filter(array_merge(['range' => $range], $chosen, $changes), fn ($value) => $value !== null);
    return '?' . http_build_query($query);
}

/** @return array{string, array} The condition on visits, and its values. */
function condition(int $from, int $to, array $chosen): array
{
    $sql = 'visits.at >= :from AND visits.at < :to';
    $values = ['from' => $from, 'to' => $to];
    foreach ($chosen as $kind => $value) {
        $sql .= $kind === 'page'
            ? ' AND EXISTS (SELECT 1 FROM views p WHERE p.visit = visits.id AND p.page = :page)'
            : " AND visits.$kind = :$kind";
        $values[$kind] = $value;
    }
    return [$sql, $values];
}

function totals(int $from, int $to, array $chosen): array
{
    [$where, $values] = condition($from, $to, $chosen);
    return query(
        "SELECT COUNT(DISTINCT visitor) AS visitors, COUNT(*) AS visits, COALESCE(SUM(views), 0) AS views,
            COALESCE(AVG(seconds), 0) AS seconds, COALESCE(AVG(views = 1) * 100, 0) AS single FROM visits WHERE $where",
        $values
    )->fetch();
}

function top(string $kind, string $where, array $values): array
{
    return query(
        "SELECT $kind AS name, COUNT(DISTINCT visitor) AS count FROM visits WHERE $where GROUP BY $kind ORDER BY count DESC, name LIMIT 60",
        $values
    )->fetchAll();
}

/** Bars from the start to now: hours today, months when the time is long, days otherwise. */
function timeline(int $from, int $to, string $where, array $values): array
{
    $isHours = $to - $from <= 86400;
    $isMonths = $to - $from > 120 * 86400;
    $format = $isHours ? 'Y-m-d H' : ($isMonths ? 'Y-m' : 'Y-m-d');
    $sqlFormat = $isHours ? '%Y-%m-%d %H' : ($isMonths ? '%Y-%m' : '%Y-%m-%d');
    $values['shift'] = (new DateTime())->getOffset();
    $counts = query(
        "SELECT strftime('$sqlFormat', visits.at + CAST(:shift AS INTEGER), 'unixepoch') AS slot, COUNT(DISTINCT visitor) AS visitors, SUM(views) AS views
         FROM visits WHERE $where GROUP BY slot",
        $values
    )->fetchAll(PDO::FETCH_UNIQUE);
    $bars = [];
    $at = (new DateTime())->setTimestamp($from);
    if ($isMonths) {
        $at->modify('first day of this month midnight');
    }
    // Today is drawn whole, so the bars keep their width through the day.
    $end = $isHours ? $from + 86400 : $to;
    while ($at->getTimestamp() < $end) {
        $slot = $counts[$at->format($format)] ?? ['visitors' => 0, 'views' => 0];
        $bars[] = [
            'label' => $at->format($isHours ? 'H:00' : ($isMonths ? 'M Y' : 'j M')),
            'visitors' => (int) $slot['visitors'],
            'views' => (int) $slot['views'],
        ];
        $at->modify($isHours ? '+1 hour' : ($isMonths ? '+1 month' : '+1 day'));
    }
    return $bars;
}

if ($isIn) {
    $now = time();
    $today = strtotime('today');
    $from = match ($range) {
        'today' => $today,
        'all' => (int) (query('SELECT MIN(at) FROM visits')->fetchColumn() ?: $today),
        default => strtotime('-' . ((int) $range - 1) . ' days', $today),
    };
    if ($range === 'all') {
        $from = min(strtotime('-6 days', $today), strtotime('today', $from));
    }
    $total = totals($from, $now + 1, $chosen);
    // The same stretch of time just before, up to the same hour.
    $back = $range === 'today' ? 86400 : (int) $range * 86400;
    $before = $range === 'all' ? null : totals($from - $back, $now - $back, $chosen);
    [$where, $values] = condition($from, $now + 1, $chosen);
    $bars = timeline($from, $now + 1, $where, $values);
    $pages = query(
        "SELECT page AS name, COUNT(*) AS count, AVG(v.seconds) AS seconds FROM views v JOIN visits ON visits.id = v.visit
         WHERE $where GROUP BY page ORDER BY count DESC, page LIMIT 60",
        $values
    )->fetchAll();
    $actions = query(
        "SELECT action, detail, COUNT(*) AS count FROM actions a JOIN visits ON visits.id = a.visit
         WHERE $where GROUP BY action, detail ORDER BY count DESC LIMIT 60",
        $values
    )->fetchAll();
    $campaigns = query(
        "SELECT campaign AS name, COUNT(DISTINCT visitor) AS count FROM visits WHERE $where AND campaign <> '' GROUP BY campaign ORDER BY count DESC LIMIT 20",
        $values
    )->fetchAll();
    $live = live();
}

/* --------------------------------------------------------------- drawing */

function change(string $key): string
{
    global $total, $before;
    if ($before === null || (int) $before['visits'] === 0) {
        return '';
    }
    $old = (float) $before[$key];
    if ($old == 0.0) {
        return '';
    }
    $percent = (int) round(((float) $total[$key] - $old) / $old * 100);
    $words = $percent === 0 ? 'same as before' : ($percent > 0 ? "up $percent%" : 'down ' . -$percent . '%');
    return "<span class=\"change\">$words</span>";
}

function panel(string $title, string $kind, array $rows, string $unit, string $empty): void
{
    global $chosen;
    $most = max(1, ...array_map(fn ($row) => (int) $row['count'], $rows ?: [['count' => 1]]));
    $hasTime = $kind === 'page';
    $row = function (array $row) use ($kind, $most, $hasTime, $chosen): void {
        $value = (string) $row['name'];
        $name = e(name_of($kind, $value));
        $isOn = ($chosen[$kind] ?? null) === $value;
        $share = round((int) $row['count'] / $most * 100, 1);
        echo "<tr><th scope=\"row\"><span class=\"bar\" style=\"width:$share%\"></span>";
        echo isset(FILTERS[$kind]) ? '<a href="' . e(link_to([$kind => $isOn ? null : $value])) . "\">$name</a>" : "<span>$name</span>";
        echo '</th>', $hasTime ? '<td>' . length((float) $row['seconds']) . '</td>' : '', '<td>' . number_format((int) $row['count']) . '</td></tr>';
    };
    echo '<section class="panel"><h2>', e($title), '</h2>';
    if (!$rows) {
        echo '<p class="empty">', e($empty), '</p></section>';
        return;
    }
    $head = '<thead><tr><th scope="col"><span class="sr">Name</span></th>' . ($hasTime ? '<th scope="col">Average time</th>' : '') . "<th scope=\"col\">$unit</th></tr></thead>";
    echo "<table>$head<tbody>";
    array_map($row, array_slice($rows, 0, ROWS));
    echo '</tbody></table>';
    if (count($rows) > ROWS) {
        echo '<details><summary>', count($rows) - ROWS, " more</summary><table><tbody>";
        array_map($row, array_slice($rows, ROWS));
        echo '</tbody></table></details>';
    }
    echo '</section>';
}
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Visitors, Neura</title>
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<style nonce="<?= $nonce ?>">
@font-face { font-family: Geist; src: url(/fonts/Geist.woff2) format("woff2"); font-weight: 100 900; }
@font-face { font-family: Poligrapher; src: url(/fonts/Poligrapher-Bold.woff2) format("woff2"); font-weight: 700; }
:root { color-scheme: dark; --paper: #0c0d0f; --chrome: #131416; --raised: #1c1d21; --ink: #eceae4; --ink-2: #c9c8c3; --muted: #9a9b9e; --rule: #232427; --accent: #ffcf7a; --good: #7fd0a4; }
* { box-sizing: border-box; margin: 0; }
body { background: var(--paper); color: var(--ink); font: 400 14px/20px Geist, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
a { color: inherit; text-decoration: none; }
a:hover { text-decoration: underline; text-underline-offset: 3px; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
h1 { font: 700 44px/44px Poligrapher, sans-serif; letter-spacing: -.03em; }
h2 { font-weight: 500; font-size: 15px; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.wrap { max-width: 1240px; margin: 0 auto; padding: 32px 24px 64px; }
.top { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 20px; }
.tools { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; }
.ranges { display: flex; }
.ranges a { padding: 8px 12px; border-radius: 6px; color: var(--muted); }
.ranges a[aria-current] { background: var(--raised); color: var(--ink); }
.ranges a:hover { color: var(--ink); text-decoration: none; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
.chips a { background: var(--raised); border-radius: 6px; padding: 6px 10px; }
.live { display: flex; align-items: center; gap: 8px; margin-top: 10px; color: var(--ink-2); }
.live i { width: 8px; height: 8px; border-radius: 50%; background: var(--muted); }
.live.on i { background: var(--good); }
.poster { display: grid; grid-template-columns: 1.5fr repeat(4, 1fr); margin-top: 28px; border-radius: 12px; overflow: hidden; background: var(--chrome); }
.poster > div { padding: 22px 20px; border-left: 1px solid var(--rule); }
.poster > div:first-child { background: #f3b53a; color: #17130f; border: 0; }
.poster dt { font-size: 14px; color: var(--muted); }
.poster dd { margin: 6px 0 0; font-size: 28px; line-height: 34px; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.poster > div:first-child dt, .poster > div:first-child .change { color: #17130f; }
.poster > div:first-child dd { font: 700 64px/60px Poligrapher, sans-serif; letter-spacing: -.04em; }
.change { display: block; margin-top: 4px; font-size: 13px; line-height: 18px; letter-spacing: 0; color: var(--muted); }
.poster dd .change { font-family: Geist, sans-serif; font-weight: 400; }
.panel { background: var(--chrome); border-radius: 12px; padding: 18px 20px 14px; min-width: 0; }
.chart { margin-top: 16px; }
.plot { position: relative; display: flex; align-items: flex-end; gap: 2px; height: 200px; margin-top: 18px; padding-top: 18px; background: linear-gradient(var(--rule), var(--rule)) 0 17px / 100% 1px no-repeat; border-bottom: 1px solid #303236; }
.plot .most { position: absolute; top: 0; left: 0; font-size: 12px; line-height: 14px; color: var(--muted); }
.slot { position: relative; flex: 1; height: 100%; display: flex; align-items: flex-end; justify-content: center; outline-offset: -2px; }
.slot b { width: 100%; max-width: 40px; background: var(--accent); border-radius: 4px 4px 0 0; }
.slot:hover { background: var(--raised); }
.tip { position: absolute; bottom: calc(100% - 14px); left: 50%; transform: translateX(-50%); display: none; z-index: 2; white-space: nowrap; background: var(--raised); box-shadow: 0 0 0 1px #303236, 0 4px 8px -4px #000; border-radius: 6px; padding: 6px 10px; font-size: 13px; line-height: 18px; pointer-events: none; }
.slot:hover .tip, .slot:focus-visible .tip { display: block; }
.slot:nth-child(-n+5) .tip { left: 0; transform: none; }
.slot:nth-last-child(-n+4) .tip { left: auto; right: 0; transform: none; }
.axis { display: flex; justify-content: space-between; margin-top: 8px; font-size: 12px; color: var(--muted); }
.grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 16px; margin-top: 16px; }
.grid > * { grid-column: span 2; }
.grid > .half { grid-column: span 3; }
.half .panel { height: 100%; }
table { width: 100%; border-collapse: separate; border-spacing: 0 2px; table-layout: fixed; }
thead th { font-weight: 400; font-size: 12px; color: var(--muted); text-align: right; }
thead th:not(:first-child), td { width: 84px; }
tbody th { position: relative; font-weight: 400; text-align: left; padding: 7px 8px; overflow-wrap: anywhere; }
tbody th > :not(.bar) { position: relative; }
.bar { position: absolute; inset: 0 auto 0 0; background: #2a241a; border-radius: 0 4px 4px 0; }
td { text-align: right; color: var(--ink-2); font-variant-numeric: tabular-nums; }
details { margin-top: 4px; }
summary { padding: 6px 8px; color: var(--muted); cursor: pointer; }
.empty { padding: 18px 0 14px; color: var(--muted); max-width: 44ch; }
.foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px 32px; margin-top: 24px; color: var(--muted); font-size: 13px; }
.foot p { max-width: 74ch; }
label.skip { display: flex; align-items: center; gap: 8px; min-height: 32px; }
input[type=checkbox] { accent-color: var(--accent); width: 16px; height: 16px; }
button { font: inherit; font-weight: 500; border: 0; border-radius: 8px; padding: 10px 16px; background: var(--accent); color: #1d1608; cursor: pointer; }
button.quiet { background: none; color: var(--muted); padding: 8px 0; font-weight: 400; }
button.quiet:hover { color: var(--ink); }
.door { min-height: 100dvh; display: grid; place-items: center; padding: 24px; background: #f3b53a; color: #17130f; }
.door main { width: min(420px, 100%); }
.door p { margin-top: 14px; font-size: 16px; line-height: 24px; }
.door code { display: block; margin-top: 12px; padding: 12px; background: #17130f; color: var(--ink); border-radius: 6px; overflow-wrap: anywhere; font-size: 13px; }
.door form { display: flex; gap: 8px; margin-top: 20px; }
.door input { flex: 1; min-width: 0; font: inherit; font-size: 16px; padding: 10px 12px; border: 2px solid #17130f; border-radius: 8px; background: transparent; color: inherit; }
.door button { background: #17130f; color: var(--ink); }
.door :focus-visible { outline-color: #17130f; }
@media (max-width: 900px) {
  .poster { grid-template-columns: 1fr 1fr; }
  .poster > div { border-left: 0; border-top: 1px solid var(--rule); }
  .poster > div:first-child { grid-column: 1 / -1; }
  .grid > *, .grid > .half { grid-column: 1 / -1; }
  .wrap { padding: 24px 16px 48px; }
  .ranges a { padding: 12px 9px; }
}
</style>
</head>
<?php if (!$isIn) { ?>
<body class="door">
<main>
  <h1>Visitors</h1>
  <?php if ($hash === '') { ?>
    <p>This page has no password yet. Set one in a terminal on the server:</p>
    <code>php <?= e(__DIR__) ?>/set-password.php</code>
  <?php } else { ?>
    <p role="status"><?= $problem === '' ? 'Enter the password to see the numbers.' : e($problem) ?></p>
    <form method="post">
      <label class="sr" for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
      <button>Sign in</button>
    </form>
  <?php } ?>
</main>
</body>
</html>
<?php exit; }
$people = array_sum(array_column($live, 'people'));
$most = max(1, ...array_column($bars, 'visitors'));
$middle = $bars[intdiv(count($bars), 2)]['label'];
?>
<body>
<main class="wrap">
  <header class="top">
    <div>
      <h1>Visitors</h1>
      <p class="live<?= $people ? ' on' : '' ?>" id="live" aria-live="polite"><i aria-hidden="true"></i><span></span></p>
    </div>
    <div class="tools">
      <nav class="ranges" aria-label="Time">
        <?php foreach (RANGES as $key => $label) { $key = (string) $key; ?>
          <a href="<?= e(link_to(['range' => $key])) ?>"<?= $key === $range ? ' aria-current="page"' : '' ?>><?= $label ?></a>
        <?php } ?>
      </nav>
      <form method="post"><button class="quiet" name="leave" value="1">Sign out</button></form>
    </div>
  </header>
  <?php if ($chosen) { ?>
    <p class="chips">
      <?php foreach ($chosen as $kind => $value) { ?>
        <a href="<?= e(link_to([$kind => null])) ?>" title="Remove this filter"><?= FILTERS[$kind] ?>: <?= e(name_of($kind, $value)) ?> ×</a>
      <?php } ?>
    </p>
  <?php } ?>

  <dl class="poster">
    <div><dt>Visitors</dt><dd><?= number_format((int) $total['visitors']) ?><?= change('visitors') ?></dd></div>
    <div><dt>Visits</dt><dd><?= number_format((int) $total['visits']) ?><?= change('visits') ?></dd></div>
    <div><dt>Pages opened</dt><dd><?= number_format((int) $total['views']) ?><?= change('views') ?></dd></div>
    <div><dt>Average time</dt><dd><?= length((float) $total['seconds']) ?><?= change('seconds') ?></dd></div>
    <div><dt>Left after one page</dt><dd><?= round((float) $total['single']) ?>%<?= change('single') ?></dd></div>
  </dl>

  <section class="panel chart">
    <h2>Visitors by <?= $range === 'today' ? 'hour' : (count($bars) && preg_match('~\d{4}$~', $bars[0]['label']) ? 'month' : 'day') ?></h2>
    <div class="plot">
      <span class="most"><?= number_format($most) ?></span>
      <?php foreach ($bars as $bar) {
          $tip = "{$bar['label']}: " . number_format($bar['visitors']) . ' visitors, ' . number_format($bar['views']) . ' pages'; ?>
        <div class="slot" tabindex="0" role="img" aria-label="<?= $tip ?>"><b style="height:<?= round($bar['visitors'] / $most * 100, 1) ?>%"></b><span class="tip" aria-hidden="true"><?= $tip ?></span></div>
      <?php } ?>
    </div>
    <p class="axis" aria-hidden="true"><span><?= $bars[0]['label'] ?></span><span><?= $middle ?></span><span><?= end($bars)['label'] ?></span></p>
  </section>

  <div class="grid">
    <div class="half"><?php panel('Pages', 'page', $pages, 'Opened', 'Nobody has opened a page in this time.') ?></div>
    <div class="half"><?php panel('Where they came from', 'source', top('source', $where, $values), 'Visitors', 'No visits in this time.') ?></div>
    <?php
    panel('Countries', 'country', top('country', $where, $values), 'Visitors', 'No visits in this time.');
    panel('What they did', 'action', array_map(fn ($row) => ['name' => ucfirst($row['action']) . ($row['detail'] === '' ? '' : ": {$row['detail']}"), 'count' => $row['count']], $actions), 'Times', 'Templates opened, code copied, networks shared and lesson answers show up here.');
    panel('First page', 'entry', array_map(fn ($row) => ['name' => name_of('page', $row['name']), 'count' => $row['count']], top('entry', $where, $values)), 'Visitors', 'No visits in this time.');
    panel('Devices', 'device', top('device', $where, $values), 'Visitors', 'No visits in this time.');
    panel('Browsers', 'browser', top('browser', $where, $values), 'Visitors', 'No visits in this time.');
    panel('Systems', 'os', top('os', $where, $values), 'Visitors', 'No visits in this time.');
    panel('Languages', 'language', top('language', $where, $values), 'Visitors', 'No visits in this time.');
    panel('Campaigns', 'campaign', $campaigns, 'Visitors', 'Add ?utm_source=linkedin&utm_campaign=launch to a link you share, and it is counted here.');
    ?>
  </div>

  <footer class="foot">
    <p>Someone who comes back on another day counts as a new visitor, because nothing that could recognise them is kept. Countries come from the device's time zone. Times are in <?= date_default_timezone_get() ?>.</p>
    <label class="skip"><input type="checkbox" id="skip"> Leave out my visits from this browser</label>
  </footer>
</main>
<script nonce="<?= $nonce ?>">
const line = document.getElementById("live");
const show = (rows) => {
  const people = rows.reduce((sum, row) => sum + row.people, 0);
  line.classList.toggle("on", people > 0);
  line.lastElementChild.textContent = people === 0
    ? "Nobody is here right now"
    : `${people} here now: ${rows.map((row) => `${row.page}${row.people > 1 ? ` (${row.people})` : ""}`).join(", ")}`;
};
show(<?= json_encode(array_map(fn ($row) => ['page' => name_of('page', $row['page']), 'people' => (int) $row['people']], $live), JSON_HEX_TAG) ?>);
setInterval(async () => {
  if (document.hidden) return;
  const answer = await fetch("?live=1").catch(() => null);
  if (answer?.ok) show(await answer.json().catch(() => []));
}, 20000);

const skip = document.getElementById("skip");
skip.checked = localStorage.getItem("neura_skip_visits") !== null;
skip.addEventListener("change", () => {
  if (skip.checked) localStorage.setItem("neura_skip_visits", "1");
  else localStorage.removeItem("neura_skip_visits");
});
</script>
</body>
</html>
