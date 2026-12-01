#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
safe_config.py — محمل إعدادات آمن لملفات الجدول (schedule.py).

يستخدم وحدة `ast` لتقييم abliteral-calls فقط (قواميس، قوائم، أعداد، سلاسل،
منطقيات، ومجموعات) دون تنفيذ أي كود برمجي عشوائي. هذا يمنع ثغرات
تنفيذ الأكواد عن بُعد (Arbitrary Code Execution) التي كانت تنتج عن
استخدام `runpy.run_path` على ملف schedule.py الذي يُ controll parcialmente
من جانب المستخدم/البيانات.

يدعم فقط التعابير التالية:
  * literacy: الأعداد، السلاسل، القيم المنطقية، None
  * المجموعات: القوائم، القواميس، المجموعات (sets)، الأزمنة (tuples)
  * العمليات الأحادية البسيطة (+, -, not) على الأعداد المنطقية

أي شيء آخر (استدعاءات دوال، استيراد مكتبات، وصول لسمات، إلخ) يرفع خطأً.
"""

from __future__ import annotations

import ast
import operator
from typing import Any


class SafeConfigError(ValueError):
    """يُرفع عند وجود تعبير غير مسموح به في ملف الإعدادات."""


#'operadores الأحادية المسموح بها على الأعداد المنطقية فقط
_UNARY_OPS = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
    ast.Not: operator.not_,
}


def _eval_node(node: ast.AST) -> Any:
    """يقيّم عقدة AST واحدة ويعيد قيمتها إذا كانت آمنة."""
    # الأعداد والنصوص والمنطقيات و None (جميع الإصدارات تشمل Python 3.14+)
    if isinstance(node, ast.Constant):
        if isinstance(node.value, (int, float, complex, str, bool)) or node.value is None:
            return node.value
        raise SafeConfigError(f"قيمة ثابتة غير مسموحة: {node.value!r}")

    # القوائم
    if isinstance(node, ast.List):
        return [_eval_node(elt) for elt in node.elts]

    # الأزمنة (tuples)
    if isinstance(node, ast.Tuple):
        return tuple(_eval_node(elt) for elt in node.elts)

    # المجموعات (sets) — Python 3.8+
    if isinstance(node, ast.Set):
        return {_eval_node(elt) for elt in node.elts}

    # القواميس — المفاتيح والقيم يجب أن تكون حرفيّة أيضًا
    if isinstance(node, ast.Dict):
        result: dict = {}
        for key_node, value_node in zip(node.keys, node.values):
            key = _eval_node(key_node)
            if not isinstance(key, (str, int, float, bool, tuple, frozenset)):
                raise SafeConfigError("مفتاح القاموس غير حرفي")
            result[key] = _eval_node(value_node)
        return result

    # العمليات الأحادية على الأعداد المنطقية فقط
    if isinstance(node, ast.UnaryOp):
        op = _UNARY_OPS.get(type(node.op))
        if op is None:
            raise SafeConfigError(f"عملية أحادية غير مسموحة: {type(node.op).__name__}")
        value = _eval_node(node.operand)
        if not isinstance(value, (int, float, bool)) or isinstance(value, bool) and type(node.op) is not ast.Not:
            # boolean فقط مع not، الأعداد مع +/- 
            if not (isinstance(value, bool) and type(node.op) is ast.Not):
                if not isinstance(value, (int, float)) or isinstance(value, bool):
                    raise SafeConfigError("عامل التشغيل الأحادي يدعم الأعداد أو المنطق فقط")
        return op(value)

    raise SafeConfigError(f"تعبير غير مسموح في ملف الإعدادات: {type(node).__name__}")


def load_config(path: str) -> dict:
    """
    يحمّل ملف Python الإعدادات ويقيّم فقط التعابير الحرفيّة.

    يرفع SafeConfigError إذا وجد أي تعبير غير مسموح (استدعاء دالة، استيراد،
    وصول لسمة، إلخ).

    @param path  مسار الملف (مثال: txtData/2026_2027_1/schedule.py)
    @return      قاموس المحتوى الخام (المتغيرات العليا في الملف)
    """
    with open(path, "r", encoding="utf-8") as fh:
        source = fh.read()

    try:
        tree = ast.parse(source, filename=path)
    except SyntaxError as exc:
        raise SafeConfigError(f"خط في بناء ملف الإعدادات {path}: {exc}") from exc

    config: dict[str, Any] = {}
    for node in tree.body:
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name):
                    config[target.id] = _eval_node(node.value)
                else:
                    raise SafeConfigError("تعليمات الإسناد غير مسموحة إلا لمتغير بسيط")
        elif isinstance(node, ast.AnnAssign):
            if isinstance(node.target, ast.Name) and node.value is not None:
                config[node.target.id] = _eval_node(node.value)
        elif isinstance(node, (ast.Import, ast.ImportFrom)):
            raise SafeConfigError("استيراد المكتبات غير مسموح في ملف الإعدادات")
        elif isinstance(node, ast.Expr):
            # تعابير عارية (مثل استدعاءات دوال) — ممنوعة
            raise SafeConfigError("التعابير العارية غير مسموحة في ملف الإعدادات")
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            raise SafeConfigError("تعريف الدوال أو الأصناف غير مسموح في ملف الإعدادات")
        elif isinstance(node, (ast.If, ast.For, ast.While, ast.With, ast.Try)):
            raise SafeConfigError("ب닙ع التحكم غير مسموح في ملف الإعدادات")
        else:
            raise SafeConfigError(f"عبارة غير مسموحة في ملف الإعدادات: {type(node).__name__}")

    return config


if __name__ == "__main__":
    import sys

    if len(sys.argv) != 2:
        print("الاستخدام: python safe_config.py <مسار الملف>")
        sys.exit(2)

    try:
        data = load_config(sys.argv[1])
        print("تم تحميل الإعدادات بنجاح:")
        for key, value in data.items():
            print(f"  {key} = {value!r}")
    except SafeConfigError as exc:
        print(f"خطأ أمان: {exc}", file=sys.stderr)
        sys.exit(1)
