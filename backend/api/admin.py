from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User, Feedback, UploadedFile, CSVSession

@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ['username', 'email', 'role', 'is_active']
    fieldsets = UserAdmin.fieldsets + (('Role', {'fields': ('role',)}),)

@admin.register(Feedback)
class FeedbackAdmin(admin.ModelAdmin):
    list_display = ['user', 'rating', 'created_at']

@admin.register(UploadedFile)
class UploadedFileAdmin(admin.ModelAdmin):
    list_display = ['user', 'original_filename', 'uploaded_at']

@admin.register(CSVSession)
class CSVSessionAdmin(admin.ModelAdmin):
    list_display = ['user', 'updated_at']
    readonly_fields = ['raw_data', 'corrected_data']
