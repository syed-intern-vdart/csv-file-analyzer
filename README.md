# CSV File Analyzer

## Quick Start

### Backend

```bash
cd backend
pip install -r requirements.txt
python manage.py makemigrations
python manage.py migrate
python manage.py createsuperuser   # create an admin account
python manage.py runserver
```

### Frontend

```bash
cd frontend
npm install
npm start
```

---

## API Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| POST | /api/login/ | Login, returns JWT tokens |
| POST | /api/logout/ | Blacklist refresh token |
| POST | /api/register/ | Admin-only: create user |
| GET/PATCH | /api/profile/ | View / edit own profile |
| POST | /api/change-password/ | Change password |
| POST | /api/upload-csv/ | Upload & validate CSV |
| POST | /api/auto-correct/ | Spell-correct CSV in session |
| POST | /api/fill-null/ | Fill a single null cell |
| GET | /api/download/ | Download corrected CSV |
| POST | /api/feedback/ | Submit rating + review |
| GET | /api/admin/users/ | Admin: list all users |
| GET | /api/admin/feedbacks/ | Admin: list all feedback |

---

## Creating Users (via Django shell)

```python
python manage.py shell
from api.models import User
User.objects.create_user(username='alice', password='pass123', role='user', email='alice@example.com')
User.objects.create_user(username='bob', password='pass123', role='admin')
```

---

## Notes

- JWT tokens are stored in `localStorage`
- CSV data is held in Django session between upload → correct → download
- Protected fields (name, father_name, user_id, etc.) are never spell-corrected
- Null values are never modified by auto-correct
