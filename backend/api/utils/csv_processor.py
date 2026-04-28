"""
Column-aware CSV validation and correction.
"""
import re
import pandas as pd
from spellchecker import SpellChecker

spell = SpellChecker()

PROTECTED_FIELDS = {
    'name', 'first_name', 'last_name', 'father_name', 'mother_name',
    'pet_name', 'user_id', 'id', 'username'
}

DATE_KEYWORDS    = {'dob', 'date', 'birth', 'created', 'updated', 'joined', 'expiry', 'deadline', 'timestamp'}
EMAIL_KEYWORDS   = {'email', 'mail'}
PHONE_KEYWORDS   = {'phone', 'mobile', 'contact', 'tel', 'fax'}
NUMBER_KEYWORDS  = {'age', 'salary', 'price', 'cost', 'amount', 'score', 'marks', 'grade', 'rating', 'count', 'quantity', 'year', 'number', 'num', 'total', 'percent'}
DOMAIN_KEYWORDS  = {'subject', 'course', 'topic', 'skill', 'technology', 'tech', 'language', 'field', 'domain', 'area', 'module', 'department', 'dept', 'major', 'specialization'}
FRUIT_KEYWORDS   = {'fruit', 'fruits', 'food', 'item', 'product'}
GENDER_KEYWORDS  = {'gender', 'sex'}

FRUITS = {
    'apple', 'banana', 'mango', 'orange', 'grape', 'strawberry', 'watermelon',
    'pineapple', 'papaya', 'guava', 'peach', 'pear', 'plum', 'cherry', 'lemon',
    'lime', 'coconut', 'pomegranate', 'kiwi', 'blueberry', 'raspberry',
    'blackberry', 'melon', 'apricot', 'fig', 'lychee', 'avocado',
    'dragonfruit', 'jackfruit', 'passion', 'mulberry', 'gooseberry',
}

GENDERS = {'male', 'female', 'other', 'm', 'f'}

ABBREVIATIONS = {
    'js': 'JavaScript', 'ts': 'TypeScript', 'py': 'Python', 'cpp': 'C++',
    'cs': 'C#', 'html': 'HTML', 'css': 'CSS', 'sql': 'SQL',
    'ml': 'Machine Learning', 'ai': 'Artificial Intelligence',
    'dl': 'Deep Learning', 'nlp': 'Natural Language Processing',
    'cv': 'Computer Vision', 'oop': 'Object Oriented Programming',
    'db': 'Database', 'api': 'Application Programming Interface',
    'ui': 'User Interface', 'ux': 'User Experience',
    'os': 'Operating System', 'ds': 'Data Structures',
    'dsa': 'Data Structures and Algorithms',
    'maths': 'Mathematics', 'math': 'Mathematics', 'sci': 'Science',
    'eng': 'English', 'bio': 'Biology', 'chem': 'Chemistry',
    'phys': 'Physics', 'geo': 'Geography', 'hist': 'History',
    'eco': 'Economics', 'acc': 'Accounting', 'stat': 'Statistics',
    'mgmt': 'Management', 'hr': 'Human Resources',
    'it': 'Information Technology', 'ict': 'Information and Communication Technology',
}

DATE_PATTERNS = [
    r'^\d{4}-\d{2}-\d{2}$',
    r'^\d{2}/\d{2}/\d{4}$',
    r'^\d{2}-\d{2}-\d{4}$',
    r'^\d{2}\.\d{2}\.\d{4}$',
    r'^\d{1,2} \w+ \d{4}$',
]


def _col_type(col: str) -> str:
    c = col.lower().strip()
    if c in PROTECTED_FIELDS or 'name' in c or c == 'user_id':
        return 'protected'
    if any(k in c for k in DATE_KEYWORDS):
        return 'date'
    if any(k in c for k in EMAIL_KEYWORDS):
        return 'email'
    if any(k in c for k in PHONE_KEYWORDS):
        return 'phone'
    if any(k in c for k in NUMBER_KEYWORDS):
        return 'number'
    if any(k in c for k in FRUIT_KEYWORDS):
        return 'fruit'
    if any(k in c for k in GENDER_KEYWORDS):
        return 'gender'
    if any(k in c for k in DOMAIN_KEYWORDS):
        return 'domain'
    return 'text'


def _is_valid_date(val):
    return any(re.match(p, str(val).strip()) for p in DATE_PATTERNS)

def _is_hash(val):
    v = str(val).strip()
    if re.match(r'^[a-fA-F0-9]{16,}$', v): return True
    if re.match(r'^[A-Za-z0-9+/]{20,}={0,2}$', v) and len(v) > 20: return True
    return False

def _is_invalid_marker(val):
    """Catch ###, ***,  or similar placeholder/error markers."""
    return bool(re.match(r'^[#*@!$%^&]{2,}$', str(val).strip()))

def _is_valid_email(val):
    return bool(re.match(r'^[\w\.-]+@[\w\.-]+\.\w{2,}$', str(val).strip()))

def _is_valid_phone(val):
    digits = re.sub(r'[\s\-\+\(\)]', '', str(val))
    return digits.isdigit() and 7 <= len(digits) <= 15

def _closest_fruit(word):
    spell_fruit = SpellChecker(language=None)
    spell_fruit.word_frequency.load_words(FRUITS)
    candidates = spell_fruit.candidates(word.lower())
    return sorted(candidates)[0] if candidates else None


def validate_csv(df: pd.DataFrame) -> dict:
    null_report     = {}
    spelling_report = {}
    invalid_report  = {}

    for col in df.columns:
        null_rows = df[df[col].isnull()].index.tolist()
        if null_rows:
            null_report[col] = [int(i) for i in null_rows]

        col_type = _col_type(col)
        if col_type == 'protected':
            continue

        col_errors   = {}
        col_invalids = {}

        # For number columns, check ALL values including mixed-type columns
        # pandas may read a column as object if it has mixed types like "95" and "####"
        for idx, val in df[col].dropna().items():
            val_str = str(val).strip()

            # ── Number column ─────────────────────────────────────────────
            if col_type == 'number':
                # Flag ### markers or non-numeric strings
                if _is_invalid_marker(val_str):
                    col_invalids[int(idx)] = {
                        'original': val_str,
                        'issue': f'Invalid placeholder "{val_str}" in numeric column "{col}"',
                        'suggestion': f'Enter a valid number (e.g. 85)',
                    }
                else:
                    try:
                        float(str(val_str).replace(',', ''))
                    except ValueError:
                        col_invalids[int(idx)] = {
                            'original': val_str,
                            'issue': f'Non-numeric value "{val_str}" in numeric column "{col}"',
                            'suggestion': 'Enter a valid number (e.g. 85)',
                        }
                continue

            # Also catch ### in ANY column type
            if _is_invalid_marker(val_str):
                col_invalids[int(idx)] = {
                    'original': val_str,
                    'issue': f'Invalid placeholder "{val_str}" detected',
                    'suggestion': 'Enter the actual correct value',
                }
                continue

            # ── Date column ───────────────────────────────────────────────
            if col_type == 'date':
                if _is_hash(val_str):
                    col_invalids[int(idx)] = {
                        'original': val_str,
                        'issue': 'Hashed/encrypted value in date field',
                        'suggestion': 'Enter a valid date (e.g. 2000-01-25)',
                    }
                elif not _is_valid_date(val_str):
                    col_invalids[int(idx)] = {
                        'original': val_str,
                        'issue': 'Invalid date format',
                        'suggestion': 'Use format YYYY-MM-DD or DD/MM/YYYY',
                    }

            # ── Email column ──────────────────────────────────────────────
            elif col_type == 'email':
                if not _is_valid_email(val_str):
                    col_invalids[int(idx)] = {
                        'original': val_str,
                        'issue': 'Invalid email format',
                        'suggestion': 'Enter a valid email (e.g. user@example.com)',
                    }

            # ── Phone column ──────────────────────────────────────────────
            elif col_type == 'phone':
                if not _is_valid_phone(val_str):
                    col_invalids[int(idx)] = {
                        'original': val_str,
                        'issue': 'Invalid phone number',
                        'suggestion': 'Enter digits only, 7-15 characters',
                    }

            # ── Fruit column ──────────────────────────────────────────────
            elif col_type == 'fruit':
                if val_str.lower() not in FRUITS:
                    suggestion = _closest_fruit(val_str)
                    col_errors[int(idx)] = {
                        'original': val_str,
                        'misspelled': {val_str: suggestion or '?'},
                    }

            # ── Gender column ─────────────────────────────────────────────
            elif col_type == 'gender':
                if val_str.lower() not in GENDERS:
                    col_invalids[int(idx)] = {
                        'original': val_str,
                        'issue': 'Invalid gender value',
                        'suggestion': 'Use: Male, Female, or Other',
                    }

            # ── Domain/subject column ─────────────────────────────────────
            elif col_type == 'domain':
                words = val_str.split()
                issues = {}
                for w in words:
                    if w.lower() in ABBREVIATIONS:
                        issues[w] = ABBREVIATIONS[w.lower()]
                    elif spell.unknown([w]) and not re.match(r'^[\d\W]+$', w):
                        s = spell.correction(w)
                        if s and s != w:
                            issues[w] = s
                if issues:
                    col_errors[int(idx)] = {'original': val_str, 'misspelled': issues}

            # ── Generic text column ───────────────────────────────────────
            elif col_type == 'text':
                if _is_hash(val_str):
                    col_invalids[int(idx)] = {
                        'original': val_str,
                        'issue': 'Hashed/encrypted value detected',
                        'suggestion': 'Enter the actual plain text value',
                    }
                else:
                    words = val_str.split()
                    issues = {}
                    for w in words:
                        if not re.match(r'^[\d\W]+$', w) and spell.unknown([w]):
                            s = spell.correction(w)
                            if s and s != w:
                                issues[w] = s
                    if issues:
                        col_errors[int(idx)] = {'original': val_str, 'misspelled': issues}

        if col_errors:
            spelling_report[col] = col_errors
        if col_invalids:
            invalid_report[col] = col_invalids

    return {
        'null_fields':     null_report,
        'spelling_errors': spelling_report,
        'invalid_values':  invalid_report,
    }


def auto_correct_csv(df: pd.DataFrame) -> pd.DataFrame:
    corrected = df.copy()
    for col in corrected.columns:
        col_type = _col_type(col)
        if col_type in ('protected', 'date', 'email', 'phone', 'number', 'gender'):
            continue
        for idx, val in corrected[col].items():
            if pd.isnull(val):
                continue
            val_str = str(val).strip()
            if _is_invalid_marker(val_str):
                continue  # leave for user to fix
            if col_type == 'fruit':
                if val_str.lower() not in FRUITS:
                    s = _closest_fruit(val_str)
                    if s:
                        corrected.at[idx, col] = s.capitalize()
            elif col_type == 'domain':
                words = val_str.split()
                fixed = []
                for w in words:
                    if w.lower() in ABBREVIATIONS:
                        fixed.append(ABBREVIATIONS[w.lower()])
                    elif spell.unknown([w]) and not re.match(r'^[\d\W]+$', w):
                        s = spell.correction(w)
                        fixed.append(s if s else w)
                    else:
                        fixed.append(w)
                corrected.at[idx, col] = ' '.join(fixed)
            elif col_type == 'text':
                if not _is_hash(val_str):
                    words = val_str.split()
                    fixed = []
                    for w in words:
                        if not re.match(r'^[\d\W]+$', w) and spell.unknown([w]):
                            s = spell.correction(w)
                            fixed.append(s if s else w)
                        else:
                            fixed.append(w)
                    corrected.at[idx, col] = ' '.join(fixed)
    return corrected
