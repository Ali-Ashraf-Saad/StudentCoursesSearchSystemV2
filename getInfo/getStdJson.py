#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
getStdJson.py — أداة سطر أوامر لعرض بيانات طالب من ملفات JSON.
يحلّ مسار السنة تلقائياً (أحدث سنة متاحة) ما لم يُمرّر --year.
"""
import argparse
import json
import os
import re
import sys


def load_json(filepath):
    with open(filepath, "r", encoding="utf-8") as f:
        return json.load(f)


def resolve_year(year_arg: str | None) -> str:
    """يُعيد سنةфикация الداتا المطلوبة، أو أحدث سنة متاحة في data/."""
    data_root = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
    if year_arg:
        candidate = os.path.join(data_root, year_arg)
        if not os.path.isdir(candidate):
            raise SystemExit(f"مجلد السنة غير موجود: {candidate}")
        return year_arg

    # اختر أحدث مجلد يطابق صيغة YYYY_YYYY_[123]
    pattern = re.compile(r"^\d{4}_\d{4}_[123]$")
    years = [d for d in os.listdir(data_root) if pattern.match(d) and os.path.isdir(os.path.join(data_root, d))]
    if not years:
        raise SystemExit("لا توجد سنوات داتا متاحة في مجلد data/")
    years.sort()
    return years[-1]


def main():
    parser = argparse.ArgumentParser(description="عرض بيانات طالب من ملفات JSON")
    parser.add_argument("--year", help="صيغة YYYY_YYYY_1 (مثال: 2026_2027_1). تلقائياً: أحدث سنة.")
    args = parser.parse_args()

    try:
        year = resolve_year(args.year)
    except SystemExit:
        raise
    except Exception as exc:  # pragma: no cover - defensive
        raise SystemExit(f"فشل حلّ مسار السنة: {exc}") from exc

    data_root = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
    year_dir = os.path.join(data_root, year)

    students = load_json(os.path.join(year_dir, "students.json"))
    courses = load_json(os.path.join(year_dir, "courses.json"))
    exams = load_json(os.path.join(year_dir, "exams.json"))

    # إدخال البحث
    query = input("أدخل رقم الطالب أو جزءاً من اسمه: ").strip()
    if not query:
        print("لم تدخل شيء، انتهى البرنامج.")
        return

    # محاولة البحث
    matched_students = []
    if query.isdigit():
        # البحث المباشر بالرقم (مطابقة تامة)
        for student in students:
            if student["id"] == query:
                matched_students.append(student)
                break
    else:
        # البحث بالاسم (مطابقة جزئية)
        for student in students:
            if query in student["name"]:
                matched_students.append(student)

    if not matched_students:
        print(f"لم يتم العثور على طالب يطابق '{query}'.")
        return

    # لو النتيجة أكثر من واحد، نطلب التحديد
    selected_student = None
    if len(matched_students) == 1:
        selected_student = matched_students[0]
    else:
        print("\nتم العثور على عدة طلاب:")
        choice = input("\nاختر الرقم المناسب: ").strip()
        try:
            idx = int(choice) - 1
            selected_student = matched_students[idx]
        except (ValueError, IndexError):
            print("اختيار غير صالح.")
            return

    # عرض بيانات الطالب بالتفصيل
    student = selected_student
    sid = student["id"]
    print("\n" + "=" * 50)
    print("بيانات الطالب:")
    print(f"الاسم: {student['name']}")
    print(f"الرقم: {sid}")
    print(f"المواد المسجلة: {', '.join(student['courses'])}")
    print("=" * 50)

    if not student["courses"]:
        print("لا يوجد مواد مسجلة لهذا الطالب.")
        return

    # تجميع لجان الامتحان الخاصة بهذا الطالب
    student_exams = [exam for exam in exams if sid in exam["students"]]
    # نرتبهم حسب المادة ثم اللجنة
    student_exams.sort(key=lambda e: (e["course"], e["committee"]))

    print("\nجدول الامتحانات:")
    for exam in student_exams:
        code = exam["course"]
        course_info = courses.get(code, {})
        course_name = course_info.get("name", "غير معروف")
        print(f"\n- {code} ({course_name})")
        print(f"  اللجنة: {exam['committee']}")
        print(f"  المكان: {exam['room']}")
        print(f"  اليوم: {exam['day']}")
        print(f"  التاريخ: {exam['date']}")
        print(f"  الفترة: {exam['period']} {exam['time']}")

    # ملاحظة: لو الطالب مسجل في مادة ولكن لا توجد لجنة له بعد (نظرياً مش هيحصل)
    registered_courses = set(student["courses"])
    examined_courses = {exam["course"] for exam in student_exams}
    missing_exams = registered_courses - examined_courses
    if missing_exams:
        print("\n⚠️ المواد التالية لا توجد لها لجان مسجلة لهذا الطالب:")
        for code in missing_exams:
            print(f"  - {code}")


if __name__ == "__main__":
    main()
