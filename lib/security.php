<?php
/**
 * lib/security.php — أدوات أمان مشتركة (رؤوس، تحديد معدل، حماية كلمة المرور)
 *
 * هذا الملف يُستدعى من نقاط النهاية فقط ولا يُقدَّم عبر الويب.
 */
declare(strict_types=1);

/**
 * رؤوس أمان أساسية لردود JSON.
 */
function security_json_headers(): void
{
    if (headers_sent()) {
        return;
    }
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Permissions-Policy: geolocation=(), microphone=(), camera=(), payment=(), usb=()');
    header_remove('X-Powered-By');
}

/**
 * عنوان IP للعميل. نعتمد REMOTE_ADDR فقط.
 */
function client_ip(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    return is_string($ip) && $ip !== '' ? $ip : '0.0.0.0';
}

/**
 * تحديد معدل بسيط بنافذة ثابتة، محفوظ في ملفات مع قفل flock.
 *
 * @return array{allowed:bool, count:int, retryAfter:int}
 */
function rate_limit(string $bucket, int $limit, int $windowSeconds, string $storageDir): array
{
    $limit = max(1, $limit);
    $windowSeconds = max(1, $windowSeconds);

    if (!is_dir($storageDir)) {
        @mkdir($storageDir, 0770, true);
    }

    $key  = hash('sha256', $bucket . '|' . client_ip());
    $path = rtrim($storageDir, '/') . '/' . $key . '.json';

    $fp = @fopen($path, 'c+');
    if ($fp === false) {
        return ['allowed' => true, 'count' => 0, 'retryAfter' => 0];
    }

    $allowed    = true;
    $count      = 0;
    $retryAfter = 0;

    if (flock($fp, LOCK_EX)) {
        $raw   = stream_get_contents($fp);
        $state = json_decode((string) $raw, true);
        $now   = time();

        if (!is_array($state) || !isset($state['start'], $state['count']) || ($now - (int) $state['start']) >= $windowSeconds) {
            $state = ['start' => $now, 'count' => 0];
        }

        $state['count'] = (int) $state['count'] + 1;
        $count = $state['count'];

        if ($count > $limit) {
            $allowed    = false;
            $retryAfter = max(1, $windowSeconds - ($now - (int) $state['start']));
        }

        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, json_encode($state));
        fflush($fp);
        flock($fp, LOCK_UN);
    }
    fclose($fp);

    return ['allowed' => $allowed, 'count' => $count, 'retryAfter' => $retryAfter];
}

/**
 * يفرض حد المعدل أو يُنهي الطلب بـ 429 مع استجابة JSON.
 */
function enforce_rate_limit(string $bucket, int $limit, int $windowSeconds, string $storageDir): void
{
    $result = rate_limit($bucket, $limit, $windowSeconds, $storageDir);

    if (!$result['allowed']) {
        http_response_code(429);
        security_json_headers();
        header('Content-Type: application/json; charset=UTF-8');
        header('Retry-After: ' . $result['retryAfter']);
        echo json_encode([
            'success' => false,
            'error'   => 'rate_limited',
            'message' => 'عدد الطلبات كبير. حاول بعد قليل.',
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

/**
 * تحميل إعدادات الإدارة من config.php.
 */
function load_security_config(): array
{
    $path = dirname(__DIR__) . '/config.php';
    if (!is_file($path)) {
        return [];
    }

    $config = require $path;
    return is_array($config) ? $config : [];
}

/**
 * حماية بكلمة مرور فقط (بدون اسم مستخدم).
 *
 * إذا كانت حماية كلمة المرور معطلة (auth_enabled = false)، يُسمح بالوصول بدون كلمة مرور.
 * إذا كانت مفعلة، يُطلب كلمة المرور عبر HTTP Basic Auth وتُخزَّن كهاش.
 *
 * تستجيب ب JSON لطلبات API وصفحة HTML للمتصفح عند الحاجة.
 */
function require_password(array $config, string $rateDir): void
{
    security_json_headers();
    header('X-Robots-Tag: noindex, nofollow');

    $authEnabled = (bool) ($config['auth_enabled'] ?? false);
    $hash = $config['admin_password_hash'] ?? '';

    // الحماية معطلة — لا حاجة لكلمة مرور.
    if (!$authEnabled) {
        return;
    }

    // الحماية مفعلة ولكن لا توجد كلمة مرور محددة.
    if (!is_string($hash) || $hash === '') {
        http_response_code(503);
        header('Content-Type: application/json; charset=UTF-8');
        echo json_encode([
            'success' => false,
            'error'   => 'auth_not_configured',
            'message' => 'حماية كلمة المرور مفعلة ولكن لا توجد كلمة مرور محددة. شغّل: php bin/set-admin-password.php'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $givenPass = $_SERVER['PHP_AUTH_PW'] ?? '';

    $ok = is_string($givenPass)
        && $givenPass !== ''
        && password_verify($givenPass, $hash);

    if (!$ok) {
        $fail = rate_limit('admin-auth-fail', 20, 600, $rateDir);
        if (!$fail['allowed']) {
            http_response_code(429);
            header('Retry-After: ' . $fail['retryAfter']);
            header('Content-Type: application/json; charset=UTF-8');
            echo json_encode([
                'success' => false,
                'error'   => 'rate_limited',
                'message' => 'عدد المحاولات الفاشلة كبير. حاول لاحقًا.'
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        header('WWW-Authenticate: Basic realm="Statistics Dashboard", charset="UTF-8"');
        http_response_code(401);
        header('Content-Type: application/json; charset=UTF-8');
        echo json_encode([
            'success' => false,
            'error'   => 'authentication_required',
            'message' => 'كلمة مرور مطلوبة.'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

/**
 * رمز CSRF مشتق من سرّ ثابت (csrf_secret) إن وُجد، وإلا من هاش كلمة المرور.
 * استخدام سرّ ثابت يمنع تغيّر الرمز عند تغيير كلمة المرور.
 */
function csrf_token(array $config): string
{
    $secret = '';
    if (isset($config['csrf_secret']) && is_string($config['csrf_secret'])) {
        $secret = $config['csrf_secret'];
    }
    if ($secret === '') {
        $secret = (string) ($config['admin_password_hash'] ?? '');
    }
    if ($secret === '') {
        $secret = 'stats-default-secret-' . __FILE__;
    }
    return hash_hmac('sha256', 'stats-actions', $secret);
}

/**
 * إرجاع السرّ المستخدم لتوقيع CSRF، مع توليده عند أول كتابة.
 */
function csrf_secret_for(array $config): string
{
    $secret = $config['csrf_secret'] ?? '';
    if (is_string($secret) && $secret !== '') {
        return $secret;
    }
    return bin2hex(random_bytes(32));
}

/**
 * كتابة config.php بشكل ذرّي نسبيًا، مع تحديث ذاكرة PHP المؤقتة
 * كي يرى الطلب التالي الإعدادات الجديدة فورًا.
 */
function save_security_config(string $path, array $config): bool
{
    $contents = "<?php\n"
        . "/**\n"
        . " * config.php — إعدادات محلية حسّاسة. لا تُودَع في Git.\n"
        . " * تم تحديثه عبر لوحة الإحصائيات.\n"
        . " */\n"
        . "return " . var_export($config, true) . ";\n";

    $written = @file_put_contents($path, $contents, LOCK_EX);
    if ($written === false) {
        return false;
    }

    @chmod($path, 0600);
    clearstatcache(true, $path);
    if (function_exists('opcache_invalidate')) {
        @opcache_invalidate($path, true);
    }
    return true;
}

function csrf_valid(array $config, ?string $token): bool
{
    if (!is_string($token) || $token === '') {
        return false;
    }
    return hash_equals(csrf_token($config), $token);
}

/**
 * إرسال استجابة JSON وإنهاء السكربت.
 */
function api_json(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
