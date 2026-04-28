import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import api from '../services/api';
import {
  Box, Container, Typography, Paper, TextField, Button,
  Alert, Divider, CircularProgress
} from '@mui/material';

export default function SettingsPage() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState({ first_name: '', last_name: '', email: '' });
  const [passwords, setPasswords] = useState({ old_password: '', new_password: '' });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/api/profile/').then(({ data }) => setProfile({
      first_name: data.first_name || '',
      last_name: data.last_name || '',
      email: data.email || '',
    }));
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.patch('/api/profile/', profile);
      setMsg({ type: 'success', text: 'Profile updated successfully' });
    } catch {
      setMsg({ type: 'error', text: 'Failed to update profile' });
    } finally {
      setLoading(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/api/change-password/', passwords);
      setMsg({ type: 'success', text: 'Password changed successfully' });
      setPasswords({ old_password: '', new_password: '' });
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.error || 'Failed to change password' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f5f6fa' }}>
      <Navbar title="Settings" />
      <Container maxWidth="sm" sx={{ py: 4 }}>
        <Button onClick={() => navigate(-1)} sx={{ mb: 2 }}>← Back</Button>
        <Typography variant="h5" fontWeight={700} mb={3}>Account Settings</Typography>

        {msg.text && <Alert severity={msg.type} sx={{ mb: 3 }} onClose={() => setMsg({ type: '', text: '' })}>{msg.text}</Alert>}

        {/* Profile */}
        <Paper sx={{ p: 3, borderRadius: 3, mb: 3 }}>
          <Typography variant="h6" fontWeight={600} mb={2}>Edit Profile</Typography>
          <form onSubmit={saveProfile}>
            <TextField fullWidth label="First Name" margin="normal" value={profile.first_name}
              onChange={(e) => setProfile({ ...profile, first_name: e.target.value })} />
            <TextField fullWidth label="Last Name" margin="normal" value={profile.last_name}
              onChange={(e) => setProfile({ ...profile, last_name: e.target.value })} />
            <TextField fullWidth label="Email" type="email" margin="normal" value={profile.email}
              onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
            <Button type="submit" variant="contained" sx={{ mt: 2 }} disabled={loading}>
              {loading ? <CircularProgress size={20} /> : 'Save Changes'}
            </Button>
          </form>
        </Paper>

        <Divider sx={{ my: 3 }} />

        {/* Password */}
        <Paper sx={{ p: 3, borderRadius: 3 }}>
          <Typography variant="h6" fontWeight={600} mb={2}>Change Password</Typography>
          <form onSubmit={changePassword}>
            <TextField fullWidth label="Current Password" type="password" margin="normal"
              value={passwords.old_password}
              onChange={(e) => setPasswords({ ...passwords, old_password: e.target.value })} />
            <TextField fullWidth label="New Password" type="password" margin="normal"
              value={passwords.new_password}
              onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })} />
            <Button type="submit" variant="outlined" sx={{ mt: 2 }} disabled={loading}>
              {loading ? <CircularProgress size={20} /> : 'Update Password'}
            </Button>
          </form>
        </Paper>
      </Container>
    </Box>
  );
}
