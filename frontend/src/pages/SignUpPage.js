import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import {
  Box, Card, CardContent, TextField, Button,
  Typography, Alert, CircularProgress, MenuItem
} from '@mui/material';

export default function SignUpPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: '', email: '', password: '',
    first_name: '', last_name: '', role: 'user'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/api/register/', form);
      navigate('/login', { state: { msg: 'Account created! Please log in.' } });
    } catch (err) {
      const data = err.response?.data;
      // Show first error message from DRF
      const msg = data
        ? Object.values(data).flat()[0]
        : 'Registration failed';
      setError(String(msg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: '#f0f2f5' }}>
      <Card sx={{ width: 440, borderRadius: 3, boxShadow: 4 }}>
        <CardContent sx={{ p: 4 }}>
          <Typography variant="h5" fontWeight={700} mb={1} textAlign="center">Create Account</Typography>
          <Typography variant="body2" color="text.secondary" textAlign="center" mb={3}>
            CSV File Analyzer — Register
          </Typography>

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          <form onSubmit={handleSubmit}>
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField fullWidth label="First Name" value={form.first_name} onChange={set('first_name')} margin="normal" />
              <TextField fullWidth label="Last Name"  value={form.last_name}  onChange={set('last_name')}  margin="normal" />
            </Box>
            <TextField fullWidth label="Username" required value={form.username} onChange={set('username')} margin="normal" />
            <TextField fullWidth label="Email" type="email" value={form.email} onChange={set('email')} margin="normal" />
            <TextField fullWidth label="Password" type="password" required value={form.password} onChange={set('password')} margin="normal" />
            <TextField fullWidth select label="Role" value={form.role} onChange={set('role')} margin="normal">
              <MenuItem value="user">User</MenuItem>
              <MenuItem value="admin">Admin</MenuItem>
            </TextField>

            <Button
              type="submit" fullWidth variant="contained" size="large"
              sx={{ mt: 3, py: 1.5, borderRadius: 2 }} disabled={loading}
            >
              {loading ? <CircularProgress size={22} color="inherit" /> : 'Create Account'}
            </Button>
          </form>

          <Typography variant="body2" textAlign="center" mt={2}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: '#1a1a2e', fontWeight: 600 }}>Sign In</Link>
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
