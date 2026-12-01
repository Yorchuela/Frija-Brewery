<?php
// Recuperación de contraseña SIN tablas nuevas: el código y el token se generan
// firmados (HMAC), así que no hay que guardar nada en la base de datos.
// La BD solo se usa para LEER el usuario y, al final, para actualizar la contraseña.

require_once __DIR__ . '/mail.php';

const USERS_TABLE        = 'users';
const USERS_EMAIL_COL    = 'email';
const USERS_PASSWORD_COL = 'password';

const CODE_WINDOW    = 300;  // el código cambia cada 5 min y se aceptan 2 ventanas (5 a 10 min de vigencia)
const RESET_SECONDS  = 900;  // tiempo para escribir la nueva contraseña tras verificar el código
const MAX_ATTEMPTS   = 5;    // intentos fallidos de código
const LOCK_SECONDS   = 900;  // bloqueo tras agotar intentos
const RESEND_SECONDS = 60;   // espera mínima entre envíos al mismo correo

// ---------- utilidades ----------

function pr_json(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode($body);
    exit;
}

function pr_input(): array
{
    $data = json_decode(file_get_contents('php://input'), true);
    return is_array($data) ? $data : [];
}

function pr_email(string $email): string
{
    return strtolower(trim($email));
}

function pr_secret(): string
{
    $s = getenv('PASSWORD_RESET_SECRET');
    if (!$s || strlen($s) < 32) {
        error_log('PASSWORD_RESET_SECRET no está configurada (mínimo 32 caracteres).');
        pr_json(500, ['error' => 'Servidor mal configurado.']);
    }
    return $s;
}

function pr_b64(string $d): string
{
    return rtrim(strtr(base64_encode($d), '+/', '-_'), '=');
}

function pr_unb64(string $d): string
{
    return (string) base64_decode(strtr($d, '-_', '+/'));
}

// Contadores de intentos/espera en archivos temporales (sin usar la BD).
function pr_estado_ruta(string $clave): string
{
    return sys_get_temp_dir() . '/pr_' . hash('sha256', $clave) . '.json';
}

function pr_estado_leer(string $clave): array
{
    $ruta = pr_estado_ruta($clave);
    $data = is_file($ruta) ? json_decode((string) file_get_contents($ruta), true) : null;
    if (!is_array($data) || ($data['until'] ?? 0) < time()) {
        return ['count' => 0, 'until' => 0];
    }
    return $data;
}

function pr_estado_guardar(string $clave, int $count, int $segundos): void
{
    file_put_contents(
        pr_estado_ruta($clave),
        json_encode(['count' => $count, 'until' => time() + $segundos]),
        LOCK_EX
    );
}

function pr_estado_borrar(string $clave): void
{
    @unlink(pr_estado_ruta($clave));
}

// ---------- acceso a BD ----------

// Devuelve el hash de contraseña actual del usuario, o null si no existe (solo lectura).
function pr_password_actual(PDO $pdo, string $email): ?string
{
    $stmt = $pdo->prepare(
        'SELECT ' . USERS_PASSWORD_COL . ' FROM ' . USERS_TABLE . ' WHERE ' . USERS_EMAIL_COL . ' = ?'
    );
    $stmt->execute([$email]);
    $valor = $stmt->fetchColumn();
    return $valor === false ? null : (string) $valor;
}

// ÚNICO punto que necesita permiso de escritura.
// Ajusta esta función a como tu sistema permite cambiar contraseñas
// (UPDATE directo, procedimiento almacenado, otro endpoint, etc.).
function pr_actualizar_password(PDO $pdo, string $email, string $nuevaPassword): bool
{
    try {
        $stmt = $pdo->prepare(
            'UPDATE ' . USERS_TABLE . ' SET ' . USERS_PASSWORD_COL . ' = ? WHERE ' . USERS_EMAIL_COL . ' = ?'
        );
        // IMPORTANTE: usa el mismo método de hash que usa tu login.
        return $stmt->execute([password_hash($nuevaPassword, PASSWORD_DEFAULT), $email]);
    } catch (Throwable $e) {
        error_log('No se pudo actualizar la contraseña: ' . $e->getMessage());
        return false;
    }
}

// ---------- código y token firmados ----------

// El código depende del correo, de la contraseña actual (se invalida al cambiarla) y del tiempo.
function pr_codigo(string $email, string $pwdActual, int $ventana): string
{
    $fp = hash('sha256', $pwdActual);
    $h  = hash_hmac('sha256', "code|$email|$fp|$ventana", pr_secret());
    return str_pad((string) (hexdec(substr($h, 0, 8)) % 1000000), 6, '0', STR_PAD_LEFT);
}

function pr_crear_token(string $email, string $pwdActual): string
{
    $payload = pr_b64(json_encode([
        'e'   => $email,
        'fp'  => hash('sha256', $pwdActual),
        'exp' => time() + RESET_SECONDS,
    ]));
    return $payload . '.' . hash_hmac('sha256', 'token|' . $payload, pr_secret());
}

// Devuelve true si el token es válido, no expiró y la contraseña no ha cambiado desde entonces.
function pr_token_valido(string $token, string $email, string $pwdActual): bool
{
    $partes = explode('.', $token);
    if (count($partes) !== 2) {
        return false;
    }

    [$payload, $firma] = $partes;
    $esperada = hash_hmac('sha256', 'token|' . $payload, pr_secret());
    if (!hash_equals($esperada, $firma)) {
        return false;
    }

    $data = json_decode(pr_unb64($payload), true);
    return is_array($data)
        && ($data['e'] ?? '') === $email
        && ($data['exp'] ?? 0) >= time()
        && hash_equals((string) ($data['fp'] ?? ''), hash('sha256', $pwdActual));
}

// ---------- endpoints ----------

// POST /auth/forgot-password   { Email }
function forgot_password(PDO $pdo): void
{
    $email = pr_email(pr_input()['Email'] ?? '');

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        pr_json(400, ['error' => 'Correo inválido.']);
    }

    $claveEspera = 'send|' . $email;

    // Si se envió un código hace poco, no enviar otro (responde igual).
    if (pr_estado_leer($claveEspera)['until'] === 0) {
        pr_estado_guardar($claveEspera, 1, RESEND_SECONDS);

        $pwd = pr_password_actual($pdo, $email);
        if ($pwd !== null) {
            enviarCodigo($email, pr_codigo($email, $pwd, intdiv(time(), CODE_WINDOW)));
        }
    }

    // Siempre 200: no revelar si el correo existe.
    pr_json(200, ['status' => 'ok']);
}

// POST /auth/verify-code   { Email, Code }
function verify_code(PDO $pdo): void
{
    $in     = pr_input();
    $email  = pr_email($in['Email'] ?? '');
    $codigo = trim($in['Code'] ?? '');

    $claveIntentos = 'try|' . $email;
    $estado = pr_estado_leer($claveIntentos);

    if ($estado['count'] >= MAX_ATTEMPTS) {
        pr_json(429, ['error' => 'Demasiados intentos.']);
    }

    $pwd = pr_password_actual($pdo, $email);
    $ok  = false;

    if ($pwd !== null) {
        $ventana = intdiv(time(), CODE_WINDOW);
        $ok = hash_equals(pr_codigo($email, $pwd, $ventana), $codigo)
           || hash_equals(pr_codigo($email, $pwd, $ventana - 1), $codigo);
    }

    if (!$ok) {
        pr_estado_guardar($claveIntentos, $estado['count'] + 1, LOCK_SECONDS);
        pr_json(401, ['error' => 'El código es incorrecto o ya expiró.']);
    }

    pr_estado_borrar($claveIntentos);
    pr_json(200, ['status' => 'ok', 'data' => ['reset_token' => pr_crear_token($email, $pwd)]]);
}

// POST /auth/reset-password   { Email, ResetToken, NewPassword }
function reset_password(PDO $pdo): void
{
    $in       = pr_input();
    $email    = pr_email($in['Email'] ?? '');
    $token    = (string) ($in['ResetToken'] ?? '');
    $password = (string) ($in['NewPassword'] ?? '');

    if (strlen($password) < 8) {
        pr_json(400, ['error' => 'La contraseña debe tener al menos 8 caracteres.']);
    }

    $pwd = pr_password_actual($pdo, $email);

    if ($pwd === null || !pr_token_valido($token, $email, $pwd)) {
        pr_json(401, ['error' => 'La sesión de recuperación expiró. Vuelve a empezar.']);
    }

    if (!pr_actualizar_password($pdo, $email, $password)) {
        pr_json(500, ['error' => 'No fue posible actualizar la contraseña.']);
    }

    // Al cambiar la contraseña, el token y los códigos anteriores dejan de ser válidos.
    pr_json(200, ['status' => 'ok']);
}
