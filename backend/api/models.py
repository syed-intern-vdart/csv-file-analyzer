from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    ROLE_CHOICES = [('admin', 'Admin'), ('user', 'User')]
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default='user')

    def __str__(self):
        return f"{self.username} ({self.role})"


class UploadedFile(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='uploads')
    file = models.FileField(upload_to='uploads/')
    original_filename = models.CharField(max_length=255)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.original_filename} by {self.user.username}"


class CSVSession(models.Model):
    """Stores CSV data per user between upload → correct → download."""
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='csv_session')
    raw_data = models.TextField(blank=True)        # original uploaded CSV as JSON
    corrected_data = models.TextField(blank=True)  # after auto-correct as JSON
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"CSVSession({self.user.username})"


class Feedback(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='feedbacks')
    rating = models.PositiveSmallIntegerField()  # 1–5
    review = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user.username} - {self.rating}/5"
