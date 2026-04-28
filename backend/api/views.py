import io
import pandas as pd
from django.http import HttpResponse
from rest_framework import status, generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework_simplejwt.tokens import RefreshToken

from .models import User, Feedback, CSVSession
from .serializers import (
    UserSerializer, RegisterSerializer,
    ChangePasswordSerializer, FeedbackSerializer
)
from .utils.csv_processor import validate_csv, auto_correct_csv


def get_csv_session(user):
    obj, _ = CSVSession.objects.get_or_create(user=user)
    return obj


# ─── Auth ─────────────────────────────────────────────────────────────────────

class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')
        try:
            user = User.objects.get(username=username)
        except User.DoesNotExist:
            return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)
        if not user.check_password(password):
            return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)
        refresh = RefreshToken.for_user(user)
        return Response({
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user': UserSerializer(user).data,
        })


class LogoutView(APIView):
    def post(self, request):
        try:
            token = RefreshToken(request.data.get('refresh'))
            token.blacklist()
        except Exception:
            pass
        return Response({'message': 'Logged out successfully'})


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]

    def perform_create(self, serializer):
        if serializer.validated_data.get('role') == 'admin':
            user = self.request.user
            if not user.is_authenticated or user.role != 'admin':
                from rest_framework.exceptions import PermissionDenied
                raise PermissionDenied("Only admins can create admin accounts.")
        serializer.save()


# ─── Profile ──────────────────────────────────────────────────────────────────

class ProfileView(APIView):
    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        if 'role' in request.data and request.user.role != 'admin':
            return Response({'error': 'Cannot change role'}, status=status.HTTP_403_FORBIDDEN)
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        if not request.user.check_password(serializer.validated_data['old_password']):
            return Response({'error': 'Old password is incorrect'}, status=status.HTTP_400_BAD_REQUEST)
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save()
        return Response({'message': 'Password updated successfully'})


# ─── CSV Upload ───────────────────────────────────────────────────────────────

ACCEPTED_EXTENSIONS = {'.csv', '.xlsx', '.xls', '.ods'}

def _read_file(file) -> pd.DataFrame:
    name = file.name.lower()
    if name.endswith('.csv'):
        return pd.read_csv(file)
    elif name.endswith(('.xlsx', '.xls')):
        return pd.read_excel(file, engine='openpyxl')
    elif name.endswith('.ods'):
        return pd.read_excel(file, engine='odf')
    raise ValueError(f'Unsupported file type: {file.name}')


class UploadCSVView(APIView):
    def post(self, request):
        file = request.FILES.get('file')
        if not file:
            return Response({'error': 'No file provided'}, status=status.HTTP_400_BAD_REQUEST)
        ext = '.' + file.name.rsplit('.', 1)[-1].lower() if '.' in file.name else ''
        if ext not in ACCEPTED_EXTENSIONS:
            return Response({'error': 'Unsupported file type. Accepted: CSV, XLSX, XLS, ODS'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            df = _read_file(file)
        except Exception as e:
            return Response({'error': f'Failed to parse file: {str(e)}'}, status=status.HTTP_400_BAD_REQUEST)

        report = validate_csv(df)
        csv_session = get_csv_session(request.user)
        csv_session.raw_data = df.to_json()
        csv_session.corrected_data = ''
        csv_session.save()

        return Response({
            'columns': list(df.columns),
            'row_count': len(df),
            'preview': df.head(5).fillna('').to_dict(orient='records'),
            'errors': report,
        })


# ─── Auto Correct ─────────────────────────────────────────────────────────────

class AutoCorrectView(APIView):
    def post(self, request):
        csv_session = get_csv_session(request.user)
        if not csv_session.raw_data:
            return Response({'error': 'No CSV data found. Upload a file first.'}, status=status.HTTP_400_BAD_REQUEST)

        df = pd.read_json(csv_session.raw_data)
        corrected_df = auto_correct_csv(df)
        csv_session.corrected_data = corrected_df.to_json()
        csv_session.save()

        null_rows = []
        for col in corrected_df.columns:
            for idx in corrected_df[corrected_df[col].isnull()].index:
                null_rows.append({
                    'row_index': int(idx),
                    'column': col,
                    'row_data': {k: ('' if pd.isnull(v) else v) for k, v in corrected_df.loc[idx].items()}
                })

        return Response({
            'corrected_preview': corrected_df.head(5).fillna('').to_dict(orient='records'),
            'null_rows': null_rows,
            'total_rows': len(corrected_df),
        })


# ─── Fill Null ────────────────────────────────────────────────────────────────

class FillNullView(APIView):
    def post(self, request):
        csv_session = get_csv_session(request.user)
        json_data = csv_session.corrected_data or csv_session.raw_data
        if not json_data:
            return Response({'error': 'No CSV data found. Upload a file first.'}, status=status.HTTP_400_BAD_REQUEST)

        row_index = request.data.get('row_index')
        column    = request.data.get('column')
        value     = request.data.get('value')

        if row_index is None or not column:
            return Response({'error': 'row_index and column are required'}, status=status.HTTP_400_BAD_REQUEST)

        df = pd.read_json(json_data)
        if column not in df.columns:
            return Response({'error': f'Column "{column}" not found'}, status=status.HTTP_400_BAD_REQUEST)

        df.at[int(row_index), column] = value
        csv_session.corrected_data = df.to_json()
        csv_session.save()

        null_rows = []
        for col in df.columns:
            for idx in df[df[col].isnull()].index:
                null_rows.append({
                    'row_index': int(idx),
                    'column': col,
                    'row_data': {k: ('' if pd.isnull(v) else v) for k, v in df.loc[idx].items()}
                })

        return Response({
            'message': 'Value updated',
            'updated_row': {k: ('' if pd.isnull(v) else v) for k, v in df.loc[int(row_index)].items()},
            'updated_preview': df.head(5).fillna('').to_dict(orient='records'),
            'null_rows': null_rows,
        })


# ─── Download ─────────────────────────────────────────────────────────────────

class DownloadCSVView(APIView):
    def post(self, request):
        csv_session = get_csv_session(request.user)
        json_data = csv_session.corrected_data or csv_session.raw_data
        if not json_data:
            return Response({'error': 'No data available for download.'}, status=status.HTTP_400_BAD_REQUEST)

        df = pd.read_json(json_data)
        fmt = request.data.get('format', 'csv').lower()

        if fmt == 'xlsx':
            buffer = io.BytesIO()
            with pd.ExcelWriter(buffer, engine='openpyxl') as writer:
                df.to_excel(writer, index=False, sheet_name='Data')
            buffer.seek(0)
            response = HttpResponse(buffer.getvalue(), content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
            response['Content-Disposition'] = 'attachment; filename="corrected_data.xlsx"'
        else:
            buffer = io.StringIO()
            df.to_csv(buffer, index=False)
            buffer.seek(0)
            response = HttpResponse(buffer.getvalue(), content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename="corrected_data.csv"'

        response['Access-Control-Expose-Headers'] = 'Content-Disposition'
        return response


# ─── Feedback ─────────────────────────────────────────────────────────────────

class FeedbackView(APIView):
    def post(self, request):
        serializer = FeedbackSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(user=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ─── Admin ────────────────────────────────────────────────────────────────────

class AdminUserListView(APIView):
    def get(self, request):
        if request.user.role != 'admin':
            return Response({'error': 'Forbidden'}, status=status.HTTP_403_FORBIDDEN)
        users = User.objects.filter(role='user').values('id', 'username', 'email', 'first_name', 'last_name')
        return Response(list(users))


class AdminFeedbackListView(APIView):
    def get(self, request):
        if request.user.role != 'admin':
            return Response({'error': 'Forbidden'}, status=status.HTTP_403_FORBIDDEN)
        feedbacks = Feedback.objects.select_related('user').order_by('-created_at')
        return Response(FeedbackSerializer(feedbacks, many=True).data)
