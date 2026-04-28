from django.urls import path
from .views import (
    LoginView, LogoutView, RegisterView,
    ProfileView, ChangePasswordView,
    UploadCSVView, AutoCorrectView, FillNullView, DownloadCSVView,
    FeedbackView,
    AdminUserListView, AdminFeedbackListView,
)

urlpatterns = [
    path('login/', LoginView.as_view(), name='login'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('register/', RegisterView.as_view(), name='register'),
    path('profile/', ProfileView.as_view(), name='profile'),
    path('change-password/', ChangePasswordView.as_view(), name='change-password'),
    path('upload-csv/', UploadCSVView.as_view(), name='upload-csv'),
    path('auto-correct/', AutoCorrectView.as_view(), name='auto-correct'),
    path('fill-null/', FillNullView.as_view(), name='fill-null'),
    path('download/', DownloadCSVView.as_view(), name='download'),
    path('feedback/', FeedbackView.as_view(), name='feedback'),
    path('admin/users/', AdminUserListView.as_view(), name='admin-users'),
    path('admin/feedbacks/', AdminFeedbackListView.as_view(), name='admin-feedbacks'),
]
