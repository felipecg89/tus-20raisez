<?php
/**
 * Endpoint endurecido de gestión de usuarios (Admin) para Hostinger Web Hosting (PHP)
 * - Validación estricta de Origin (anti-CSRF / abuso cross-origin)
 * - Rate limiting atómico por IP con flock exclusivo (máx. 20 peticiones / 5 min)
 * - Autenticación obligatoria mediante JWT verificado contra Supabase Auth
 * - Autorización estricta: únicamente usuarios con role = 'admin' en public.user_profiles
 * - SUPABASE_SERVICE_KEY se lee exclusivamente desde domains/<dominio>/.env (fuera de public_html)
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

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method === 'OPTIONS') {
    if ($origin !== '' && in_array($origin, $allowedOrigins, true)) {
        header('Access-Control-Allow-Methods: POST, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization');
        header('Access-Control-Max-Age: 86400');
    }
    http_response_code(204);
    exit;
}

if (!in_array($method, ['POST', 'DELETE'], true)) {
    http_response_code(405);
    echo json_encode(['error' => 'Método no permitido']);
    exit;
}

// 1. Limitar tamaño máximo del payload (16 KB)
$rawInput = file_get_contents('php://input', false, null, 0, 16385);
if ($rawInput === false || strlen($rawInput) > 16384) {
    http_response_code(413);
    echo json_encode(['error' => 'Tamaño de solicitud excedido']);
    exit;
}

$data = json_decode($rawInput !== '' ? $rawInput : '{}', true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['error' => 'JSON inválido']);
    exit;
}

// 1.5. Rate Limiting atómico con flock exclusivo (máx. 20 peticiones / 5 min por IP)
$clientIp = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$privateTmpBase = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'tmp';
$rateDir = $privateTmpBase . DIRECTORY_SEPARATOR . 'trmx_ratelimit_users';
if (!is_dir($rateDir) && !@mkdir($rateDir, 0700, true)) {
    $rateDir = rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'trmx_ratelimit_users_' . substr(hash('sha256', __DIR__), 0, 8);
    if (!is_dir($rateDir)) {
        @mkdir($rateDir, 0700, true);
    }
}
$now = time();
$windowSeconds = 300;
$maxRequests = 20;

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
if ($fp !== false) {
    if (flock($fp, LOCK_EX)) {
        rewind($fp);
        $rawRate = stream_get_contents($fp);
        $decodedRate = json_decode((string)$rawRate, true);
        $history = [];
        if (is_array($decodedRate)) {
            foreach ($decodedRate as $ts) {
                if (is_int($ts) && ($now - $ts) < $windowSeconds) {
                    $history[] = $ts;
                }
            }
        }
        if (count($history) >= $maxRequests) {
            flock($fp, LOCK_UN);
            fclose($fp);
            header('Retry-After: ' . $windowSeconds);
            http_response_code(429);
            echo json_encode(['error' => 'Demasiadas solicitudes. Intenta de nuevo en unos minutos.']);
            exit;
        }
        $history[] = $now;
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, json_encode($history));
        fflush($fp);
        flock($fp, LOCK_UN);
    }
    fclose($fp);
}

// 2. Cargar variables de entorno desde domains/<dominio>/.env (un nivel arriba de public_html)
function loadEnvVariables(): array {
    $env = [];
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
                    $val = trim(trim($parts[1]), "\"'");
                    $env[$key] = $val;
                }
            }
            break;
        }
    }

    foreach (['SUPABASE_URL', 'VITE_SUPABASE_URL', 'SUPABASE_SERVICE_KEY'] as $k) {
        $sysVal = getenv($k);
        if ($sysVal !== false && $sysVal !== '') {
            $env[$k] = $sysVal;
        }
    }

    return $env;
}

function getBearerToken(): string {
    $authHeader = $_SERVER['HTTP_AUTHORIZATION']
        ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
        ?? '';

    if ($authHeader === '' && function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) {
            if (strtolower($k) === 'authorization') {
                $authHeader = (string)$v;
                break;
            }
        }
    }

    if (preg_match('/^Bearer\s+(\S+)$/i', trim($authHeader), $matches)) {
        return $matches[1];
    }
    return '';
}

function supabaseRequest(string $method, string $url, array $headers, ?array $payload = null): array {
    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
    curl_setopt($ch, CURLOPT_TIMEOUT, 15);
    curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);
    curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, 2);

    if ($payload !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
    }

    $body = curl_exec($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr = curl_error($ch);
    curl_close($ch);

    if ($body === false) {
        return ['status' => 502, 'data' => null, 'error' => $curlErr];
    }

    $decoded = json_decode($body, true);
    return ['status' => $status, 'data' => $decoded, 'raw' => $body];
}

$env = loadEnvVariables();
$supabaseUrl = rtrim($env['SUPABASE_URL'] ?? $env['VITE_SUPABASE_URL'] ?? '', '/');
$serviceKey  = trim($env['SUPABASE_SERVICE_KEY'] ?? '');

if ($supabaseUrl === '' || $serviceKey === '' || !preg_match('/^https:\/\/[a-zA-Z0-9.-]+$/', $supabaseUrl)) {
    error_log('[USERS PHP] Faltan SUPABASE_URL o SUPABASE_SERVICE_KEY en .env fuera de public_html');
    http_response_code(503);
    echo json_encode([
        'error' => 'Servicio de gestión de usuarios temporalmente no disponible.',
    ]);
    exit;
}

// 3. Verificar JWT del solicitante contra Supabase Auth
$token = getBearerToken();
if ($token === '') {
    http_response_code(401);
    echo json_encode(['error' => 'Sesión no autorizada. Inicia sesión nuevamente.']);
    exit;
}

$authCheck = supabaseRequest('GET', $supabaseUrl . '/auth/v1/user', [
    'apikey: ' . $serviceKey,
    'Authorization: Bearer ' . $token,
]);

if ($authCheck['status'] !== 200 || empty($authCheck['data']['id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Token de sesión inválido o expirado.']);
    exit;
}

$requesterId = (string)$authCheck['data']['id'];

// 4. Verificar que el solicitante tenga rol 'admin' en public.user_profiles
$roleCheck = supabaseRequest(
    'GET',
    $supabaseUrl . '/rest/v1/user_profiles?id=eq.' . rawurlencode($requesterId) . '&select=role&limit=1',
    [
        'apikey: ' . $serviceKey,
        'Authorization: Bearer ' . $serviceKey,
    ]
);

$requesterRole = is_array($roleCheck['data']) && isset($roleCheck['data'][0]['role'])
    ? (string)$roleCheck['data'][0]['role']
    : '';

if ($roleCheck['status'] !== 200 || $requesterRole !== 'admin') {
    http_response_code(403);
    echo json_encode(['error' => 'Acceso denegado: solo administradores pueden gestionar usuarios.']);
    exit;
}

$adminHeaders = [
    'Content-Type: application/json',
    'apikey: ' . $serviceKey,
    'Authorization: Bearer ' . $serviceKey,
];

// 5. POST -> Crear usuario en Supabase Auth + registrar perfil con rol
if ($method === 'POST') {
    $email = strtolower(trim((string)($data['email'] ?? '')));
    $email = preg_replace('/[\s\r\n\0]+/', '', $email);
    $password = (string)($data['password'] ?? '');
    $role = trim((string)($data['role'] ?? 'agente'));

    if ($email === '' || strlen($email) > 120 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        http_response_code(400);
        echo json_encode(['error' => 'Ingresa un correo electrónico válido.']);
        exit;
    }

    if (!in_array($role, ['admin', 'agente', 'cliente'], true)) {
        http_response_code(400);
        echo json_encode(['error' => 'Rol no permitido.']);
        exit;
    }

    $minPassLen = $role === 'admin' ? 12 : 8;
    if (strlen($password) < $minPassLen || strlen($password) > 128) {
        http_response_code(400);
        echo json_encode([
            'error' => $role === 'admin'
                ? 'Las cuentas de administrador requieren una contraseña de al menos 12 caracteres.'
                : 'La contraseña debe tener entre 8 y 128 caracteres.',
        ]);
        exit;
    }

    $createRes = supabaseRequest('POST', $supabaseUrl . '/auth/v1/admin/users', $adminHeaders, [
        'email' => $email,
        'password' => $password,
        'email_confirm' => true,
        'app_metadata' => ['role' => $role],
    ]);

    if ($createRes['status'] < 200 || $createRes['status'] >= 300 || empty($createRes['data']['id'])) {
        $rawMsg = strtolower((string)($createRes['data']['msg'] ?? $createRes['data']['message'] ?? ''));
        error_log('[USERS PHP] Error creando usuario (' . $createRes['status'] . '): ' . $rawMsg);
        $safeMsg = strpos($rawMsg, 'already') !== false || strpos($rawMsg, 'registered') !== false
            ? 'Ya existe una cuenta registrada con ese correo electrónico.'
            : 'No se pudo crear el usuario. Verifica los datos e intenta de nuevo.';
        http_response_code($createRes['status'] >= 400 && $createRes['status'] < 500 ? $createRes['status'] : 400);
        echo json_encode(['error' => $safeMsg]);
        exit;
    }

    $newUserId = (string)$createRes['data']['id'];
    $createdAt = (string)($createRes['data']['created_at'] ?? gmdate('c'));

    $profileHeaders = array_merge($adminHeaders, [
        'Prefer: resolution=merge-duplicates,return=representation',
    ]);

    $profileRes = supabaseRequest(
        'POST',
        $supabaseUrl . '/rest/v1/user_profiles?on_conflict=id',
        $profileHeaders,
        [
            'id' => $newUserId,
            'email' => $email,
            'role' => $role,
        ]
    );

    if ($profileRes['status'] < 200 || $profileRes['status'] >= 300) {
        supabaseRequest('DELETE', $supabaseUrl . '/auth/v1/admin/users/' . rawurlencode($newUserId), $adminHeaders);
        error_log('[USERS PHP] Error asignando perfil para ' . $newUserId);
        http_response_code(500);
        echo json_encode(['error' => 'No se pudo asignar el perfil y rol del usuario.']);
        exit;
    }

    error_log('[USERS AUDIT] admin=' . $requesterId . ' action=create target=' . $newUserId . ' role=' . $role);

    http_response_code(201);
    echo json_encode([
        'id' => $newUserId,
        'email' => $email,
        'role' => $role,
        'created_at' => $createdAt,
        'message' => 'Usuario creado y confirmado correctamente.',
    ]);
    exit;
}

// 6. DELETE -> Eliminar usuario por completo de Supabase Auth y user_profiles
if ($method === 'DELETE') {
    $targetId = trim((string)($data['id'] ?? $_GET['id'] ?? ''));

    if (!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i', $targetId)) {
        http_response_code(400);
        echo json_encode(['error' => 'ID de usuario inválido.']);
        exit;
    }

    if (strtolower($targetId) === strtolower($requesterId)) {
        http_response_code(400);
        echo json_encode(['error' => 'Por seguridad no puedes eliminar tu propia cuenta activa.']);
        exit;
    }

    $delAuth = supabaseRequest(
        'DELETE',
        $supabaseUrl . '/auth/v1/admin/users/' . rawurlencode($targetId),
        $adminHeaders
    );

    if ($delAuth['status'] < 200 || $delAuth['status'] >= 300) {
        error_log('[USERS PHP] Error eliminando usuario ' . $targetId . ' (' . $delAuth['status'] . ')');
        http_response_code(400);
        echo json_encode(['error' => 'No se pudo eliminar el usuario en Supabase Auth.']);
        exit;
    }

    supabaseRequest(
        'DELETE',
        $supabaseUrl . '/rest/v1/user_profiles?id=eq.' . rawurlencode($targetId),
        $adminHeaders
    );

    error_log('[USERS AUDIT] admin=' . $requesterId . ' action=delete target=' . $targetId);

    http_response_code(200);
    echo json_encode(['message' => 'Usuario eliminado por completo de la plataforma y Supabase Auth.']);
    exit;
}
