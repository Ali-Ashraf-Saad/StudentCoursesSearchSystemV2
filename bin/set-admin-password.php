<?php
/**
 * bin/set-admin-password.php — توليد كلمة مرور مشفّرة للوحة الإحصائيات.
 *
 * الاستخدام:
 *   php bin/set-admin-password.php     # يطلب إدخال كلمة المرور ويحفظها في config.php
 *   php bin/set-admin-password.php --force   # الكتابة فوق config.php إذا كان موجوداً
 *
 *сценарий ينشئ config.php بالصيغة التالية:
 *   return [
 *       'auth_enabled'          => true,
 *       'admin_password_hash' => '<هاش كلمة المرور>',
 *       'csrf_secret'         => '<سرّ عشوائي ثابت لرموز CSRF>',
 *   ];
 */
declare(strict_types=1);

$root = dirname(__DIR__);
$configPath = $root . '/config.php';

$options = getopt('', ['force']);
$force = array_key_exists('force', $options);

if (is_file($configPath) && !$force) {
    fwrite(STDERR, "config.php موجود بالفعل. استخدم --force للكتابة فوقه.\n");
    exit(1);
}

function read_hidden(string $prompt): string
{
    fwrite(STDERR, $prompt);
    $stty = trim((string) @shell_exec('stty -g 2>/dev/null'));
    if ($stty !== '') {
        shell_exec('stty -echo 2>/dev/null');
    }
    $value = (string) fgets(STDIN);
    if ($stty !== '') {
        shell_exec('stty ' . escapeshellarg($stty) . ' 2>/dev/null');
    }
    fwrite(STDERR, "\n");
    return $value;
}

$password = rtrim(read_hidden('أدخل كلمة مرور لوحة الإحصائيات: '), "\r\n");
$confirm = rtrim(read_hidden('تأكيد كلمة المرور: '), "\r\n");

if ($password === '') {
    fwrite(STDERR, "كلمة المرور لا يمكن أن تكون فارغة.\n");
    exit(1);
}

if ($password !== $confirm) {
    fwrite(STDERR, "كلمتا المرور غير متطابقتين.\n");
    exit(1);
}

$hash = password_hash($password, PASSWORD_DEFAULT);

$contents = "<?php\n"
    . "/**\n"
    . " * config.php — إعدادات محلية حسّاسة. لا تُودَع في Git.\n"
    . " * تم إنشاؤه بواسطة bin/set-admin-password.php\n"
    . " */\n"
    . "return [\n"
    . "    'auth_enabled'          => true,\n"
    . "    'admin_password_hash' => " . var_export($hash, true) . ",\n"
    . "    'csrf_secret'         => " . var_export(bin2hex(random_bytes(32)), true) . ",\n"
    . "];\n";

if (file_put_contents($configPath, $contents) === false) {
    fwrite(STDERR, "تعذّر كتابة config.php\n");
    exit(1);
}

@chmod($configPath, 0600);
echo "تم حفظ كلمة المرور في config.php — الحماية مفعلة.\n";
