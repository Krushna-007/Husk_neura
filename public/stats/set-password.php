<?php
/* Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
   No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura */
/** Sets the password of the statistics page. Only from a terminal: php set-password.php */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require __DIR__ . '/lib.php';

function ask(string $question): string
{
    echo $question;
    $isTerminal = stream_isatty(STDIN);
    if ($isTerminal) {
        shell_exec('stty -echo');
    }
    $answer = rtrim((string) fgets(STDIN), "\r\n");
    if ($isTerminal) {
        shell_exec('stty echo');
    }
    echo "\n";
    return $answer;
}

$password = ask('New password, at least 10 characters: ');
if (mb_strlen($password) < 10) {
    exit("Too short. Nothing was changed.\n");
}
if (ask('The same again: ') !== $password) {
    exit("The two were different. Nothing was changed.\n");
}
$file = data_dir() . '/password';
touch($file);
chmod($file, 0600);
file_put_contents($file, password_hash($password, PASSWORD_DEFAULT));
echo "Saved. Open /stats/ on the site and sign in.\n";
