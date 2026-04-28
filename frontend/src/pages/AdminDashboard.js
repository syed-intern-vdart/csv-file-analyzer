import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import api from '../services/api';
import {
  Box, Container, Typography, Paper, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Chip,
  Rating, CircularProgress, Alert, Tabs, Tab
} from '@mui/material';

export default function AdminDashboard() {
  const [tab, setTab] = useState(0);
  const [users, setUsers] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [u, f] = await Promise.all([
          api.get('/api/admin/users/'),
          api.get('/api/admin/feedbacks/'),
        ]);
        setUsers(u.data);
        setFeedbacks(f.data);
      } catch {
        setError('Failed to load data');
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, []);

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f5f6fa' }}>
      <Navbar title="Admin Dashboard" />
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Typography variant="h4" fontWeight={700} mb={3}>Admin Panel</Typography>

        {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
          <Tab label={`Users (${users.length})`} />
          <Tab label={`Feedback (${feedbacks.length})`} />
        </Tabs>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            {tab === 0 && (
              <Paper sx={{ borderRadius: 3 }}>
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow sx={{ bgcolor: '#f0f2f5' }}>
                        <TableCell sx={{ fontWeight: 700 }}>#</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Username</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Email</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {users.map((u, i) => (
                        <TableRow key={u.id} hover>
                          <TableCell>{i + 1}</TableCell>
                          <TableCell><Chip label={u.username} size="small" /></TableCell>
                          <TableCell>{u.email || '—'}</TableCell>
                          <TableCell>{[u.first_name, u.last_name].filter(Boolean).join(' ') || '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            )}

            {tab === 1 && (
              <Paper sx={{ borderRadius: 3 }}>
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow sx={{ bgcolor: '#f0f2f5' }}>
                        <TableCell sx={{ fontWeight: 700 }}>User</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Rating</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Review</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {feedbacks.map((f) => (
                        <TableRow key={f.id} hover>
                          <TableCell>{f.username}</TableCell>
                          <TableCell><Rating value={f.rating} readOnly size="small" /></TableCell>
                          <TableCell>{f.review || '—'}</TableCell>
                          <TableCell>{new Date(f.created_at).toLocaleDateString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            )}
          </>
        )}
      </Container>
    </Box>
  );
}
