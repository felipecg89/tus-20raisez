<?php
/**
 * Endpoint SMTP endurecido para Hostinger Web Hosting (LiteSpeed / PHP)
 * - Validación estricta de Origin (anti-CSRF / abuso cross-origin)
 * - Límite de tamaño de carga (16 KB máx.)
 * - Rate limiting atómico con flock exclusivo + limpieza de expirados
 * - Sanitización anti-CRLF, anti-delimitadores RFC 5322 y escape HTML
 * - TLS estricto (SMTPS 465 o STARTTLS 587)
 */

ini_set('display_errors', '0');
ini_set('log_errors', '1');

header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('Vary: Origin');

$allowedOrigins = [
    'https://tusraices.click',
    'https://www.tusraices.click',
    'https://tusraices.com.mx',
    'https://www.tusraices.com.mx',
];
$serverHost = $_SERVER['SERVER_NAME'] ?? '';
if ($serverHost === 'localhost' || $serverHost === '127.0.0.1') {
    $allowedOrigins[] = 'http://localhost:8080';
    $allowedOrigins[] = 'http://127.0.0.1:8080';
    $allowedOrigins[] = 'http://localhost:5173';
    $allowedOrigins[] = 'http://127.0.0.1:5173';
}

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    if (!in_array($origin, $allowedOrigins, true)) {
        http_response_code(403);
        echo json_encode(['error' => 'Origen no autorizado']);
        exit;
    }
    header('Access-Control-Allow-Origin: ' . $origin);
}

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    if ($origin !== '' && in_array($origin, $allowedOrigins, true)) {
        header('Access-Control-Allow-Methods: POST, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type');
        header('Access-Control-Max-Age: 86400');
    }
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Método no permitido']);
    exit;
}

// 1. Limitar tamaño máximo del payload (16 KB)
$rawInput = file_get_contents('php://input', false, null, 0, 16385);
if ($rawInput === false || strlen($rawInput) > 16384) {
    http_response_code(413);
    echo json_encode(['error' => 'El tamaño del mensaje excede el límite permitido']);
    exit;
}

$data = json_decode($rawInput ?: '{}', true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['error' => 'JSON inválido']);
    exit;
}

// 2. Honeypot anti-bot
if (!empty($data['_honeypot'])) {
    http_response_code(201);
    echo json_encode(['id' => 'ok', 'emailSent' => true]);
    exit;
}

// 3. Validación y sanitización de campos antes de consumir cuota de rate-limit
$name = trim((string)($data['name'] ?? ''));
$whatsapp = trim((string)($data['whatsapp'] ?? ''));
$emailRaw = strtolower(trim((string)($data['email'] ?? '')));
$city = trim((string)($data['city'] ?? ''));
$message = trim((string)($data['message'] ?? ''));

if ($name === '' || $whatsapp === '' || $emailRaw === '' || $city === '') {
    http_response_code(400);
    echo json_encode(['error' => 'Campos requeridos faltantes']);
    exit;
}

$email = str_replace(['<', '>', '"', "'", "\0", "\r", "\n", ' '], '', mb_substr($emailRaw, 0, 100));
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(['error' => 'Formato de correo electrónico inválido']);
    exit;
}

$name = preg_replace('/[\r\n\0]+/', ' ', mb_substr($name, 0, 100));
$whatsapp = preg_replace('/[\r\n\0]+/', ' ', mb_substr($whatsapp, 0, 30));
$city = preg_replace('/[\r\n\0]+/', ' ', mb_substr($city, 0, 100));
$message = mb_substr($message, 0, 2000);

// 4. Rate Limiting atómico con flock exclusivo (máx. 5 envíos / 10 min por IP)
$clientIp = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$privateTmpBase = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'tmp';
$rateDir = $privateTmpBase . DIRECTORY_SEPARATOR . 'trmx_ratelimit';
if (!is_dir($rateDir) && !@mkdir($rateDir, 0700, true)) {
    $rateDir = rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'trmx_ratelimit_' . substr(hash('sha256', __DIR__), 0, 8);
    if (!is_dir($rateDir)) {
        @mkdir($rateDir, 0700, true);
    }
}
$now = time();
$windowSeconds = 600;
$maxRequests = 5;

// Limpieza probabilística (2%) de archivos expirados
if (mt_rand(1, 50) === 1 && ($dh = @opendir($rateDir))) {
    while (($entry = readdir($dh)) !== false) {
        if (substr($entry, -5) === '.json') {
            $full = $rateDir . DIRECTORY_SEPARATOR . $entry;
            if (@filemtime($full) < ($now - $windowSeconds)) {
                @unlink($full);
            }
        }
    }
    closedir($dh);
}

$rateFile = $rateDir . DIRECTORY_SEPARATOR . hash('sha256', $clientIp) . '.json';
$fp = @fopen($rateFile, 'c+');
if ($fp === false || !flock($fp, LOCK_EX)) {
    http_response_code(503);
    echo json_encode(['error' => 'Servicio temporalmente ocupado']);
    exit;
}

$rawHistory = stream_get_contents($fp);
$decoded = json_decode($rawHistory ?: '[]', true);
$history = [];
if (is_array($decoded)) {
    foreach ($decoded as $ts) {
        if (is_int($ts) && ($now - $ts) < $windowSeconds) {
            $history[] = $ts;
        }
    }
}

if (count($history) >= $maxRequests) {
    flock($fp, LOCK_UN);
    fclose($fp);
    header('Retry-After: 600');
    http_response_code(429);
    echo json_encode(['error' => 'Has superado el límite de mensajes permitidos. Intenta en 10 minutos.']);
    exit;
}

$history[] = $now;
ftruncate($fp, 0);
rewind($fp);
fwrite($fp, json_encode($history));
fflush($fp);
flock($fp, LOCK_UN);
fclose($fp);

function loadEnvVariables(): array {
    $env = [];
    // Seguridad: en Hostinger .env reside un nivel arriba de public_html (/home/<usuario>/.env)
    $candidates = [
        dirname(__DIR__, 2) . '/.env',
    ];

    foreach ($candidates as $file) {
        if (is_readable($file)) {
            $lines = file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            if ($lines === false) continue;
            foreach ($lines as $line) {
                $trimmed = trim($line);
                if ($trimmed === '' || strpos($trimmed, '#') === 0) continue;
                $parts = explode('=', $trimmed, 2);
                if (count($parts) === 2) {
                    $key = trim($parts[0]);
                    $val = trim($parts[1]);
                    $val = trim($val, "\"'");
                    $env[$key] = $val;
                }
            }
            break;
        }
    }

    foreach (['SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS', 'CONTACT_TO_EMAIL'] as $k) {
        $sysVal = getenv($k);
        if ($sysVal !== false && $sysVal !== '') {
            $env[$k] = $sysVal;
        }
    }

    return $env;
}

$env = loadEnvVariables();
$smtpHost = preg_replace('/[^a-zA-Z0-9.\-]/', '', $env['SMTP_HOST'] ?? 'smtp.hostinger.com');
$smtpPort = (int)($env['SMTP_PORT'] ?? 465);
$smtpUser = str_replace(["\r", "\n", "\0", '<', '>'], '', trim($env['SMTP_USER'] ?? ''));
$smtpPass = $env['SMTP_PASS'] ?? '';
$toEmail  = str_replace(["\r", "\n", "\0", '<', '>'], '', trim($env['CONTACT_TO_EMAIL'] ?? 'asesor-patrimonial@tusraices.click'));

if ($smtpUser === '' || $smtpPass === '' || !in_array($smtpPort, [465, 587], true)) {
    error_log('[SMTP PHP] Configuración SMTP ausente o puerto no seguro');
    http_response_code(500);
    echo json_encode(['error' => 'Servicio de correo temporalmente no disponible', 'emailSent' => false]);
    exit;
}

function smtpExpect($socket, array $expectedCodes): string {
    $response = '';
    while (($line = fgets($socket, 515)) !== false) {
        $response .= $line;
        if (isset($line[3]) && $line[3] === ' ') {
            break;
        }
    }
    $code = (int)substr($response, 0, 3);
    if (!in_array($code, $expectedCodes, true)) {
        throw new RuntimeException("Respuesta SMTP inesperada ($code)");
    }
    return $response;
}

function smtpSend($socket, string $cmd, array $expectedCodes): string {
    fwrite($socket, $cmd . "\r\n");
    return smtpExpect($socket, $expectedCodes);
}

try {
    $remote = ($smtpPort === 465 ? 'ssl://' : 'tcp://') . $smtpHost . ':' . $smtpPort;
    $context = stream_context_create([
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
            'crypto_method' => STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT,
        ],
    ]);

    $socket = @stream_socket_client($remote, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $context);
    if (!$socket) {
        throw new RuntimeException("No se pudo conectar a SMTP ($errno)");
    }
    stream_set_timeout($socket, 15);

    smtpExpect($socket, [220]);
    smtpSend($socket, 'EHLO tusraices.click', [250]);

    if ($smtpPort === 587) {
        smtpSend($socket, 'STARTTLS', [220]);
        $cryptoOk = stream_socket_enable_crypto(
            $socket,
            true,
            STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT
        );
        if ($cryptoOk !== true) {
            throw new RuntimeException('Fallo al negociar cifrado STARTTLS');
        }
        smtpSend($socket, 'EHLO tusraices.click', [250]);
    }

    smtpSend($socket, 'AUTH LOGIN', [334]);
    smtpSend($socket, base64_encode($smtpUser), [334]);
    smtpSend($socket, base64_encode($smtpPass), [235]);
    smtpSend($socket, 'MAIL FROM:<' . $smtpUser . '>', [250]);
    smtpSend($socket, 'RCPT TO:<' . $toEmail . '>', [250, 251]);
    smtpSend($socket, 'DATA', [354]);

    $subject = '=?UTF-8?B?' . base64_encode("Nuevo prospecto web: $name ($city)") . '?=';
    $htmlName = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
    $htmlWhatsapp = htmlspecialchars($whatsapp, ENT_QUOTES, 'UTF-8');
    $htmlEmail = htmlspecialchars($email, ENT_QUOTES, 'UTF-8');
    $htmlCity = htmlspecialchars($city, ENT_QUOTES, 'UTF-8');
    $htmlMsg = nl2br(htmlspecialchars($message, ENT_QUOTES, 'UTF-8'));

    $htmlBody = "<html><body style='font-family:Arial,sans-serif;color:#101B24;'>"
        . "<h2 style='color:#1B4965;'>Nueva Solicitud de Asesoría Patrimonial</h2>"
        . "<p><strong>Nombre:</strong> {$htmlName}</p>"
        . "<p><strong>WhatsApp / Teléfono:</strong> {$htmlWhatsapp}</p>"
        . "<p><strong>Correo:</strong> <a href='mailto:{$htmlEmail}'>{$htmlEmail}</a></p>"
        . "<p><strong>Ciudad:</strong> {$htmlCity}</p>"
        . ($message !== '' ? "<p><strong>Mensaje:</strong><br>{$htmlMsg}</p>" : "")
        . "</body></html>";

    $headers = [
        'Date: ' . date('r'),
        'From: "Tus Raices MX - Web" <' . $smtpUser . '>',
        'To: <' . $toEmail . '>',
        'Reply-To: <' . $email . '>',
        'Subject: ' . $subject,
        'MIME-Version: 1.0',
        'Content-Type: text/html; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
    ];

    $payload = implode("\r\n", $headers) . "\r\n\r\n" . chunk_split(base64_encode($htmlBody)) . "\r\n.";
    smtpSend($socket, $payload, [250]);
    @fwrite($socket, "QUIT\r\n");
    fclose($socket);

    http_response_code(201);
    echo json_encode(['id' => (string)time(), 'emailSent' => true]);
} catch (Throwable $e) {
    error_log('[SMTP PHP] ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['error' => 'No se pudo enviar el correo por SMTP', 'emailSent' => false]);
}
