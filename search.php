<?php
declare(strict_types=1);

require_once __DIR__ . '/counterFiles/counter-lib.php';
require_once __DIR__ . '/lib/security.php';

date_default_timezone_set('Africa/Cairo');
security_json_headers();
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");

// حدود الحماية من الاستنزاف والتعداد الجماعي
const MAX_RESULTS        = 20;   // أقصى عدد نتائج في الطلب الواحد
const MAX_LIMIT          = 50;   // أقصى قيمة يقبلها العميل لكلمة limit
const MAX_QUERY_LENGTH   = 64;   // أقصى طول لاستعلام البحث
const MIN_NAME_QUERY     = 3;    // أقل عدد أحرف للبحث بالاسم
const MIN_ID_QUERY       = 4;    // أقل عدد أرقام للبحث بالرقم الأكاديمي
const RATE_DIR           = __DIR__ . '/counterFiles/ratelimit';

// تحديد معدل: 60 طلب بحث في الدقيقة لكل IP
enforce_rate_limit('search', 60, 60, RATE_DIR);

function normalizeArabic(string $text): string
{
    $text = mb_strtolower($text, 'UTF-8');
    $search  = ['أ', 'إ', 'آ', 'ٱ', 'ة', 'ى'];
    $replace = ['ا', 'ا', 'ا', 'ا', 'ه', 'ي'];
    $text = str_replace($search, $replace, $text);
    $text = preg_replace('/[\x{064B}-\x{065F}]/u', '', $text) ?? $text;
    $text = preg_replace('/\s+/', '', $text) ?? $text;
    return $text;
}

function parseDate(?string $dateStr): ?DateTime
{
    if ($dateStr === null || $dateStr === '') {
        return null;
    }
    $date = DateTime::createFromFormat('d/m/Y', $dateStr);
    return $date ?: null;
}

$query = $_GET['q'] ?? '';
$query = is_string($query) ? trim($query) : '';
$query = preg_replace('/[\x00-\x1F\x7F]/u', '', $query) ?? '';
if (mb_strlen($query, 'UTF-8') > MAX_QUERY_LENGTH) {
    $query = mb_substr($query, 0, MAX_QUERY_LENGTH, 'UTF-8');
}

$year   = trim((string) ($_GET['year'] ?? ''));
$commit = ($_GET['commit'] ?? '') === '1';

$limit = (int) ($_GET['limit'] ?? MAX_RESULTS);
$limit = max(1, min($limit, MAX_LIMIT, MAX_RESULTS));

if ($query === '') {
    echo json_encode(["results" => []]);
    exit;
}

$queryNorm      = normalizeArabic($query);
$isNumberSearch = preg_match('/^\d+$/', $query) === 1;

// منع التعداد الجماعي عبر استعلام قصير جدًا
if ($isNumberSearch && strlen($query) < MIN_ID_QUERY) {
    echo json_encode(["results" => [], "message" => "أدخل 4 أرقام على الأقل من الرقم الأكاديمي"], JSON_UNESCAPED_UNICODE);
    exit;
}
if (!$isNumberSearch && mb_strlen($queryNorm, 'UTF-8') < MIN_NAME_QUERY) {
    echo json_encode(["results" => [], "message" => "أدخل 3 أحرف على الأقل من الاسم"], JSON_UNESCAPED_UNICODE);
    exit;
}

$dataRoot = __DIR__ . '/data';
if (!preg_match('/^\d{4}_\d{4}_[123]$/', $year) || !is_dir($dataRoot . '/' . $year)) {
    echo json_encode(["results" => []], JSON_UNESCAPED_UNICODE);
    exit;
}
$dataDir = $dataRoot . '/' . $year;

function readDataFile(string $dataDir, string $filename): array
{
    $path = $dataDir . '/' . $filename;
    if (!is_file($path)) {
        return [];
    }
    $data = json_decode((string) file_get_contents($path), true);
    return is_array($data) ? $data : [];
}

$students = readDataFile($dataDir, 'students.json');
$courses  = readDataFile($dataDir, 'courses.json');
$exams    = readDataFile($dataDir, 'exams.json');

$driveLinks = [
    'CS438' => 'https://drive.google.com/drive/folders/12DyDQkgaPOgR7UiBQN_-vGJsaI2hI77F',
    'IS381' => 'https://drive.google.com/drive/folders/12DyDQkgaPOgR7UiBQN_-vGJsaI2hI77F',
    'CS424' => 'https://drive.google.com/drive/folders/1sScPEPmuKz-PSBm_6eK6QboHX0PKxfnV',
    'CS323' => 'https://drive.google.com/drive/folders/1pcEuSkbQVN2qgUyrBGVYvvJYoQ8E4yod',
    'CS352' => 'https://drive.google.com/drive/folders/12OwMNWROG6WqP3QyeHNGy3OLqfifVNDv',
    'IS322' => 'https://drive.google.com/drive/folders/1HEaIpNPCB_NMwBH3VfXkltLt-kSbp0z5',
    'IS352' => 'https://drive.google.com/drive/folders/1OMmP5jZ5kxfGpplPKAfW8vyMys6r5LCU',
    'IS342' => 'https://drive.google.com/drive/folders/1NJsazUSiQuBnBHjwanSW2rjeiPT9EfYl',
    'IT341' => 'https://drive.google.com/drive/folders/1mk0F1ME4gBOnP1IioTI5abOtjHsFhoJ2',
    'IT321' => 'https://drive.google.com/drive/folders/13LXjyVZt5Ib_6E5JZOB6BO8di9s_N2kk',
    'IT313' => 'https://drive.google.com/drive/folders/1u25XQbcZZZHdE2l_WTl5Tcy5FR3ETxEf',
    'IT472' => 'https://drive.google.com/drive/folders/1P9dtq423P583o_JLf0gM8GSU8wbMtShJ',
    'IT418' => 'https://drive.google.com/drive/folders/1GdKl4ze_4LP6Bvh-VlaQeHEmDyPbdlxT',
    'CS415' => 'https://drive.google.com/drive/folders/1GdKl4ze_4LP6Bvh-VlaQeHEmDyPbdlxT',
    'IS463' => 'https://drive.google.com/drive/folders/1GdKl4ze_4LP6Bvh-VlaQeHEmDyPbdlxT',
    'CS313' => 'https://drive.google.com/drive/folders/1m3wQzwFxZj4mB-IKgiJprqpPh75qzfZR'
];

$examIndex = [];
foreach ($exams as $exam) {
    $code = $exam['course'] ?? '';
    if ($code === '') {
        continue;
    }
    foreach (($exam['students'] ?? []) as $sid) {
        $examIndex[$code][$sid] = [
            'committee' => $exam['committee'] ?? null,
            'section'   => $exam['sections'][$sid] ?? null,
            'room'      => $exam['room'] ?? null,
            'day'       => $exam['day'] ?? null,
            'date'      => $exam['date'] ?? null,
            'period'    => $exam['period'] ?? null,
            'time'      => $exam['time'] ?? null
        ];
    }
}

$results = [];

foreach ($students as $student) {
    if (count($results) >= $limit) {
        break;
    }

    $sid  = (string) ($student['id'] ?? '');
    $name = (string) ($student['name'] ?? '');
    if ($sid === '') {
        continue;
    }

    if ($isNumberSearch) {
        // مطابقة جزئية للرقم الأكاديمي
        if (strpos($sid, $query) === false) {
            continue;
        }
    } else {
        if (strpos(normalizeArabic($name), $queryNorm) === false) {
            continue;
        }
    }

    $coursesList = [];
    foreach (($student['courses'] ?? []) as $code) {
        $coursesList[] = [
            'code'      => $code,
            'name'      => $courses[$code]['name'] ?? $code,
            'exam'      => $examIndex[$code][$sid] ?? null,
            'driveLink' => $driveLinks[$code] ?? null
        ];
    }

    usort($coursesList, function ($a, $b) {
        $dateA = isset($a['exam']['date']) ? parseDate($a['exam']['date']) : null;
        $dateB = isset($b['exam']['date']) ? parseDate($b['exam']['date']) : null;
        if ($dateA !== null && $dateB !== null) return $dateA <=> $dateB;
        if ($dateA !== null && $dateB === null) return -1;
        if ($dateA === null && $dateB !== null) return 1;
        return 0;
    });

    $results[] = [
        "number"     => $sid,
        "name"       => $name,
        "department" => (string) ($student['department'] ?? ''),
        "courses"    => $coursesList
    ];
}

if ($commit && $results !== []) {
    // تسجيل البحث محدود المعدل لمنع إغراق ملف السجلات
    $commitLimit = rate_limit('search-commit', 20, 60, RATE_DIR);
    if ($commitLimit['allowed']) {
        incrementCounter(__DIR__ . '/counterFiles/logs/users.jsonl');
    }
}

echo json_encode(["results" => $results], JSON_UNESCAPED_UNICODE);
