<?php
/**
 * config.example.php — نموذج إعدادات الحماية للوحة الإحصائيات.
 *
 * انسخ هذا الملف إلى config.php ثم ولّد كلمة المرور عبر:
 *     php bin/set-admin-password.php
 *
 * لا تُودِع config.php في Git (موجود في .gitignore).
 *
 * الإعدادات:
 *   auth_enabled          — هل حماية كلمة المرور مفعلة (true/false)
 *   admin_password_hash   — هاش كلمة المرور (ينشئه السكريبت تلقائياً)
 *   csrf_secret           — سرّ عشوائي ثابت لتوقيع رموز CSRF (ينشئه السكريبت تلقائياً)
 */
return [
    'auth_enabled'          => false,
    'admin_password_hash' => '', // يضعه bin/set-admin-password.php تلقائياً
    'csrf_secret'         => '', // يضعه bin/set-admin-password.php تلقائياً
];
