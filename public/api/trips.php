<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');

$method = isset($_SERVER['REQUEST_METHOD']) ? strtoupper((string)$_SERVER['REQUEST_METHOD']) : 'GET';
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($method !== 'GET' && $method !== 'POST') {
    respond(405, array('ok' => false, 'error' => 'Method not allowed'));
}

function respond(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function str_limit($value, int $maxLen): string
{
    $str = trim((string)$value);
    if ($str === '') {
        return '';
    }
    if (function_exists('mb_substr')) {
        return mb_substr($str, 0, $maxLen, 'UTF-8');
    }
    return substr($str, 0, $maxLen);
}

function num_clamp($value, float $min, float $max, int $decimals = 2): float
{
    if (!is_numeric($value)) {
        return $min;
    }
    $n = (float)$value;
    if (is_nan($n) || is_infinite($n)) {
        return $min;
    }
    if ($n < $min) {
        $n = $min;
    } elseif ($n > $max) {
        $n = $max;
    }
    return round($n, $decimals);
}

function seed_entries(): array
{
    return array(
        array(
            'id' => 'seed-2026-12-20-2',
            'date' => '20.12',
            'note' => 'Чистые пруды → Сокольники: Ozon + стадион (17:35–18:35)',
            'hours' => 1.0,
            'rides' => 1,
            'fare' => 75,
            'transportSeparate' => true,
            'extra' => 0,
            'total' => 1275,
            'netTotal' => 1200,
        ),
        array(
            'id' => 'seed-2026-12-20-1',
            'date' => '20.12',
            'note' => 'Охотный ряд → Сокольники → Атриум (13:00–16:20)',
            'hours' => 3.5,
            'rides' => 2,
            'fare' => 75,
            'transportSeparate' => true,
            'extra' => 0,
            'total' => 2600,
            'netTotal' => 2450,
        ),
        array(
            'id' => 'seed-1',
            'date' => '19.12',
            'note' => 'День с Полиной, стадион, «Европейский» (17:00–22:00)',
            'hours' => 5.0,
            'rides' => 4,
            'fare' => 75,
            'transportSeparate' => false,
            'extra' => 0,
            'total' => 3500,
            'netTotal' => 3200,
        ),
        array(
            'id' => 'seed-2',
            'date' => '04.11',
            'note' => 'Доставка в театр Вахтангова',
            'hours' => 1.5,
            'rides' => 2,
            'fare' => 75,
            'transportSeparate' => false,
            'extra' => 0,
            'total' => 1200,
            'netTotal' => 1050,
        ),
        array(
            'id' => 'seed-3',
            'date' => '03.11',
            'note' => 'ПринтПик (Кунцевская) → Чистые пруды (такси от Карины)',
            'hours' => 2.0,
            'rides' => 2,
            'fare' => 75,
            'transportSeparate' => false,
            'extra' => 0,
            'total' => 1500,
            'netTotal' => 1350,
        ),
        array(
            'id' => 'seed-4',
            'date' => '29.10',
            'note' => 'Поездки (включая ПринтПик), транспорт ~500 ₽',
            'hours' => 3.0,
            'rides' => 0,
            'fare' => 75,
            'transportSeparate' => true,
            'extra' => 500,
            'total' => 2500,
            'netTotal' => 2000,
        ),
    );
}

function sanitize_entry($raw): ?array
{
    if (!is_array($raw)) {
        return null;
    }

    $id = isset($raw['id']) ? trim((string)$raw['id']) : '';
    if ($id === '' || !preg_match('/^[A-Za-z0-9._:-]{1,80}$/', $id)) {
        $id = 'trip-' . (int)round(microtime(true) * 1000) . '-' . mt_rand(100, 999);
    }

    $date = isset($raw['date']) ? str_limit($raw['date'], 16) : '';
    if ($date === '') {
        $date = date('d.m');
    }

    $note = isset($raw['note']) ? str_limit($raw['note'], 400) : '';
    if ($note === '') {
        $note = 'Выезд';
    }

    $hours = num_clamp($raw['hours'] ?? 0, 0.0, 48.0, 2);
    $rides = (int)num_clamp($raw['rides'] ?? 0, 0.0, 200.0, 0);
    $fare = num_clamp($raw['fare'] ?? 75, 0.0, 100000.0, 2);
    $transportSeparate = isset($raw['transportSeparate']) ? (bool)$raw['transportSeparate'] : true;
    $extra = num_clamp($raw['extra'] ?? 0, 0.0, 1000000.0, 2);
    $total = num_clamp($raw['total'] ?? 0, 0.0, 10000000.0, 2);
    $netTotal = num_clamp($raw['netTotal'] ?? $total, 0.0, 10000000.0, 2);

    return array(
        'id' => $id,
        'date' => $date,
        'note' => $note,
        'hours' => $hours,
        'rides' => $rides,
        'fare' => $fare,
        'transportSeparate' => $transportSeparate,
        'extra' => $extra,
        'total' => $total,
        'netTotal' => $netTotal,
    );
}

function resolve_data_dir(): string
{
    $candidates = array(
        // Preferred: outside public_html (not accessible over HTTP at all)
        dirname(__DIR__, 2) . '/elka_data',
        // Fallback: inside public_html/api/data (blocked via .htaccess and index.php)
        __DIR__ . '/data',
    );

    foreach ($candidates as $dir) {
        if (!@is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }
        if (@is_dir($dir) && @is_writable($dir)) {
            return $dir;
        }
    }

    respond(500, array('ok' => false, 'error' => 'Storage directory is not writable'));
    exit;
}

function read_db(string $dbFile): array
{
    if (!is_file($dbFile)) {
        return array(
            'updatedAt' => gmdate('c'),
            'entries' => seed_entries(),
            '_initialized' => true,
        );
    }

    $raw = @file_get_contents($dbFile);
    if ($raw === false || trim($raw) === '') {
        return array(
            'updatedAt' => gmdate('c'),
            'entries' => seed_entries(),
            '_initialized' => true,
        );
    }

    $decoded = json_decode($raw, true);
    if (!is_array($decoded) || !isset($decoded['entries']) || !is_array($decoded['entries'])) {
        return array(
            'updatedAt' => gmdate('c'),
            'entries' => array(),
            '_corrupted' => true,
        );
    }

    return array(
        'updatedAt' => isset($decoded['updatedAt']) ? (string)$decoded['updatedAt'] : gmdate('c'),
        'entries' => array_values($decoded['entries']),
    );
}

function write_db(string $dataDir, string $dbFile, string $backupFile, array $entries, bool $makeBackup): string
{
    $updatedAt = gmdate('c');
    $payload = array(
        'updatedAt' => $updatedAt,
        'entries' => array_values($entries),
    );

    $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    if ($json === false) {
        respond(500, array('ok' => false, 'error' => 'Failed to encode database'));
    }

    if ($makeBackup && is_file($dbFile)) {
        @copy($dbFile, $backupFile);
    }

    $tmpFile = $dataDir . '/trips.tmp.' . getmypid() . '.' . mt_rand(1000, 9999);
    $written = @file_put_contents($tmpFile, $json . "\n", LOCK_EX);
    if ($written === false) {
        @unlink($tmpFile);
        respond(500, array('ok' => false, 'error' => 'Failed to write database'));
    }
    @chmod($tmpFile, 0640);

    if (!@rename($tmpFile, $dbFile)) {
        @unlink($tmpFile);
        respond(500, array('ok' => false, 'error' => 'Failed to finalize database write'));
    }

    return $updatedAt;
}

$dataDir = resolve_data_dir();
$dbFile = $dataDir . '/trips.json';
$backupFile = $dataDir . '/trips.bak.json';
$lockFile = $dataDir . '/trips.lock';

$lockFp = @fopen($lockFile, 'c+');
if ($lockFp === false) {
    respond(500, array('ok' => false, 'error' => 'Failed to open lock file'));
}

if (!flock($lockFp, LOCK_EX)) {
    fclose($lockFp);
    respond(500, array('ok' => false, 'error' => 'Failed to lock database'));
}

try {
    $db = read_db($dbFile);
    if (!empty($db['_corrupted'])) {
        respond(500, array('ok' => false, 'error' => 'Database file is unreadable'));
    }

    $entries = $db['entries'];
    $updatedAt = $db['updatedAt'];

    if (!empty($db['_initialized'])) {
        $updatedAt = write_db($dataDir, $dbFile, $backupFile, $entries, false);
    }

    if ($method === 'GET') {
        respond(200, array(
            'ok' => true,
            'updatedAt' => $updatedAt,
            'entries' => array_values($entries),
        ));
    }

    $rawBody = file_get_contents('php://input');
    if ($rawBody === false || strlen($rawBody) > 65536) {
        respond(400, array('ok' => false, 'error' => 'Invalid request size'));
    }

    $body = json_decode($rawBody, true);
    if (!is_array($body)) {
        respond(400, array('ok' => false, 'error' => 'Invalid JSON payload'));
    }

    $action = isset($body['action']) ? (string)$body['action'] : '';

    if ($action === 'add') {
        $clean = sanitize_entry($body['entry'] ?? null);
        if ($clean === null) {
            respond(400, array('ok' => false, 'error' => 'Invalid entry'));
        }

        $exists = false;
        foreach ($entries as $item) {
            if (is_array($item) && isset($item['id']) && (string)$item['id'] === $clean['id']) {
                $exists = true;
                break;
            }
        }

        if (!$exists) {
            if (count($entries) >= 1000) {
                respond(400, array('ok' => false, 'error' => 'Log entry limit reached'));
            }
            array_unshift($entries, $clean);
            $updatedAt = write_db($dataDir, $dbFile, $backupFile, $entries, true);
        }

        respond(200, array(
            'ok' => true,
            'updatedAt' => $updatedAt,
            'entries' => array_values($entries),
        ));
    }

    if ($action === 'delete') {
        $id = isset($body['id']) ? trim((string)$body['id']) : '';
        if ($id === '' || strlen($id) > 80) {
            respond(400, array('ok' => false, 'error' => 'Invalid id'));
        }

        $next = array();
        $removed = false;
        foreach ($entries as $item) {
            if (is_array($item) && isset($item['id']) && (string)$item['id'] === $id) {
                $removed = true;
                continue;
            }
            $next[] = $item;
        }

        if ($removed) {
            $entries = $next;
            $updatedAt = write_db($dataDir, $dbFile, $backupFile, $entries, true);
        }

        respond(200, array(
            'ok' => true,
            'updatedAt' => $updatedAt,
            'entries' => array_values($entries),
        ));
    }

    if ($action === 'restore_seed') {
        $existingIds = array();
        foreach ($entries as $item) {
            if (is_array($item) && isset($item['id'])) {
                $existingIds[(string)$item['id']] = true;
            }
        }

        $added = false;
        foreach (seed_entries() as $seed) {
            if (!isset($existingIds[$seed['id']])) {
                $entries[] = $seed;
                $added = true;
            }
        }

        if ($added) {
            $updatedAt = write_db($dataDir, $dbFile, $backupFile, $entries, true);
        }

        respond(200, array(
            'ok' => true,
            'updatedAt' => $updatedAt,
            'entries' => array_values($entries),
        ));
    }

    respond(400, array('ok' => false, 'error' => 'Unknown action'));
} finally {
    flock($lockFp, LOCK_UN);
    fclose($lockFp);
}
