"""
Gemini AI — automatic record-level testing and validation.
Uses the new google-genai SDK.
"""
import json
from google import genai
from django.conf import settings


def get_client():
    return genai.Client(api_key=settings.GEMINI_API_KEY)


def test_records(df) -> dict:
    sample = df.head(100).fillna('NULL')
    csv_text = sample.to_csv(index=False)
    columns = list(df.columns)
    row_count = len(df)

    prompt = f"""You are a data quality testing expert. Test every record in this CSV dataset and find ALL issues.

Dataset:
- Rows: {row_count}
- Columns: {', '.join(columns)}

Data:
{csv_text}

Test each record for:
1. Invalid values (e.g. age=999, negative salary, hashed/encrypted values in plain text fields like DOB)
2. Wrong data types (text in number column)
3. Format errors (invalid email, phone, date format)
4. Logical inconsistencies (end_date before start_date)
5. Out-of-range values (percentage > 100, rating > 5)
6. Suspicious/anomalous values (duplicates, unrealistic values)
7. Missing required fields (NULL in important columns)
8. Hashed or encoded values that should be plain text

Return ONLY a valid JSON object with this exact structure, no extra text:
{{
  "summary": {{
    "total_rows": {row_count},
    "rows_with_issues": <number>,
    "total_issues": <number>,
    "overall_quality": "<Excellent|Good|Fair|Poor>",
    "quality_score": <0-100>
  }},
  "issues": [
    {{
      "row": <row_number_starting_from_1>,
      "column": "<column_name>",
      "value": "<actual_value>",
      "issue_type": "<Invalid Value|Format Error|Logical Error|Out of Range|Anomaly|Missing|Hashed Value>",
      "severity": "<High|Medium|Low>",
      "description": "<clear description>",
      "suggestion": "<how to fix>"
    }}
  ],
  "column_stats": [
    {{
      "column": "<column_name>",
      "issues_count": <number>,
      "most_common_issue": "<issue type or None>"
    }}
  ]
}}"""

    try:
        client = get_client()
        response = client.models.generate_content(
            model='gemini-2.0-flash',
            contents=prompt
        )
        text = response.text.strip()

        # Strip markdown code fences if present
        if '```' in text:
            text = text.split('```')[1]
            if text.startswith('json'):
                text = text[4:]
        text = text.strip()

        result = json.loads(text)
        return {'success': True, **result}

    except json.JSONDecodeError:
        return {
            'success': True,
            'summary': {
                'total_rows': row_count,
                'rows_with_issues': 0,
                'total_issues': 0,
                'overall_quality': 'Unknown',
                'quality_score': 0,
            },
            'issues': [],
            'column_stats': [],
            'raw': response.text,
        }
    except Exception as e:
        return {'success': False, 'error': str(e)}
