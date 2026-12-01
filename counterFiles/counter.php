<?php
declare(strict_types=1);

require_once __DIR__ . '/counter-lib.php';
require_once __DIR__ . '/../lib/security.php';

security_json_headers();
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

const RATE_DIR = __DIR__ . '/ratelimit';

$allowedCounters = [
    'qa'     => 'qa.jsonl',
    'course' => 'course.jsonl',
    'gpa'    => 'gpa.jsonl',
    'users'  => 'users.jsonl',
];

$counter = $_GET['counter'] ?? $_POST['counter'] ?? '';
$action  = $_GET['action'] ?? $_POST['action'] ?? '';
$counter = is_string($counter) ? $counter : '';
$action  = is_string($action) ? $action : '';

if (!isset($allowedCounters[$counter])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid counter'], JSON_UNESCAPED_UNICODE);
    exit;
}

$file = __DIR__ . '/logs/' . $allowedCounters[$counter];

try {
    if ($action === 'increment') {
        // تغيير الحالة يجب أن يكون POST وليس GET (منع CSRF/التخزين المؤقت)
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
            http_response_code(405);
            header('Allow: POST');
            echo json_encode(['success' => false, 'message' => 'Method not allowed'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        // لا يوجد حد صارم بعدد الزيارات الشرعية في الدقيقة — العداد العام للموقع
        // يجب أن يحتسب كل زيارة حقيقية. نستخدم تحديد معدل خفيف فقط للحماية من
        // الإغراق التلقائي الشديد دون التأثير على الزيارات العادية.
        enforce_rate_limit('counter-' . $counter, 600, 60, RATE_DIR);

        incrementCounter($file);

        http_response_code(204);
        exit;
    }

    $last = getCounter($file);

    echo json_encode([
        'success'   => true,
        'count'     => $last['count'],
        'last_time' => $last['time'],
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    error_log('counter.php: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Internal error'], JSON_UNESCAPED_UNICODE);
    exit;
}
