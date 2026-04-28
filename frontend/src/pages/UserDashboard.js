import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import FeedbackModal from '../components/FeedbackModal';
import NullValueModal from '../components/NullValueModal';
import api from '../services/api';
import {
  Box, Container, Typography, Button, Paper, Alert,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Chip, CircularProgress, Divider, Tooltip, Menu, MenuItem
} from '@mui/material';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import DownloadIcon from '@mui/icons-material/Download';
import SettingsIcon from '@mui/icons-material/Settings';
import EditIcon from '@mui/icons-material/Edit';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';

export default function UserDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [csvData, setCsvData]         = useState(null);
  const [correctedData, setCorrectedData] = useState(null);
  const [nullRows, setNullRows]       = useState([]);
  const [invalidRows, setInvalidRows] = useState([]);  // hashes, bad dates, bad emails
  const [loading, setLoading]         = useState('');
  const [error, setError]             = useState('');
  const [success, setSuccess]         = useState('');
  const [showFeedback, setShowFeedback] = useState(false);
  const [nullModal, setNullModal]     = useState(null);
  const [downloadAnchor, setDownloadAnchor] = useState(null);

  // ── Upload ────────────────────────────────────────────────────────────────
  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    setError(''); setSuccess('');
    setLoading('upload');
    const formData = new FormData();
    formData.append('file', file);
    try {
      const { data } = await api.post('/api/upload-csv/', formData);
      setCsvData(data);
      setCorrectedData(null);

      // Build null rows list
      const nullList = [];
      Object.entries(data.errors?.null_fields || {}).forEach(([col, rows]) => {
        rows.forEach((rowIdx) => {
          nullList.push({ row_index: rowIdx, column: col, row_data: data.preview[rowIdx] || {} });
        });
      });
      setNullRows(nullList);

      // Build invalid rows list (hashes, bad dates, bad emails, bad gender etc.)
      const invalidList = [];
      Object.entries(data.errors?.invalid_values || {}).forEach(([col, entries]) => {
        Object.entries(entries).forEach(([rowIdx, info]) => {
          invalidList.push({
            row_index: parseInt(rowIdx),
            column: col,
            original: info.original,
            issue: info.issue,
            suggestion: info.suggestion,
            row_data: data.preview[parseInt(rowIdx)] || {},
          });
        });
      });
      setInvalidRows(invalidList);

      const invalidCount = invalidList.length;
      setSuccess(`File uploaded: ${data.row_count} rows, ${data.columns.length} columns${invalidCount > 0 ? ` — ${invalidCount} invalid values detected` : ''}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Upload failed');
    } finally {
      setLoading('');
    }
  };

  // ── Auto Correct ──────────────────────────────────────────────────────────
  const handleAutoCorrect = async () => {
    setError(''); setSuccess('');
    setLoading('correct');
    try {
      const { data } = await api.post('/api/auto-correct/');
      setCorrectedData(data);
      setNullRows(data.null_rows || []);
      setSuccess(`Auto-correction complete. ${data.null_rows?.length || 0} null values remaining.`);
    } catch (err) {
      setError(err.response?.data?.error || 'Auto-correct failed');
    } finally {
      setLoading('');
    }
  };

  // ── Download ──────────────────────────────────────────────────────────────
  const handleDownload = async (format = 'csv') => {
    setDownloadAnchor(null);
    try {
      const response = await api.post('/api/download/', { format }, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `corrected_data.${format}`;
      a.click();
      window.URL.revokeObjectURL(url);
      setShowFeedback(true);
    } catch {
      setError('Download failed');
    }
  };

  // ── Fill Null ─────────────────────────────────────────────────────────────
  const handleNullSave = async (rowIndex, column, value) => {
    try {
      const { data } = await api.post('/api/fill-null/', { row_index: rowIndex, column, value });
      if (correctedData) {
        setCorrectedData((prev) => ({ ...prev, corrected_preview: data.updated_preview }));
      } else {
        setCsvData((prev) => ({ ...prev, preview: data.updated_preview }));
      }
      setNullRows(data.null_rows || []);
      setNullModal(null);
      setSuccess(`✓ Row ${rowIndex + 1} → "${column}" set to "${value}"`);
    } catch {
      setError('Failed to update value');
    }
  };

  // ── Fix Invalid Value ─────────────────────────────────────────────────────
  const handleInvalidSave = async (rowIndex, column, value) => {
    try {
      const { data } = await api.post('/api/fill-null/', { row_index: rowIndex, column, value });
      if (correctedData) {
        setCorrectedData((prev) => ({ ...prev, corrected_preview: data.updated_preview }));
      } else {
        setCsvData((prev) => ({ ...prev, preview: data.updated_preview }));
      }
      setInvalidRows((prev) => prev.filter((r) => !(r.row_index === rowIndex && r.column === column)));
      setSuccess(`✓ Fixed Row ${rowIndex + 1} → "${column}" set to "${value}"`);
    } catch {
      setError('Failed to fix value');
    }
  };

  const spellingErrorCount = csvData
    ? Object.values(csvData.errors?.spelling_errors || {}).reduce((a, c) => a + Object.keys(c).length, 0)
    : 0;
  const nullCount = csvData
    ? Object.values(csvData.errors?.null_fields || {}).reduce((a, c) => a + c.length, 0)
    : 0;
  const invalidCount = csvData
    ? Object.values(csvData.errors?.invalid_values || {}).reduce((a, c) => a + Object.keys(c).length, 0)
    : 0;

  const previewRows = correctedData ? correctedData.corrected_preview : csvData?.preview || [];
  const columns = csvData?.columns || [];

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f5f6fa' }}>
      <Navbar title="CSV File Analyzer" />

      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Box sx={{ mb: 4 }}>
          <Typography variant="h4" fontWeight={700}>Welcome, {user?.first_name || user?.username} 👋</Typography>
          <Typography color="text.secondary">Upload a CSV, Excel (.xlsx/.xls), or ODS file to validate, auto-correct, and download your data.</Typography>
        </Box>

        {error   && <Alert severity="error"   sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

        {/* Action Buttons */}
        <Box sx={{ display: 'flex', gap: 2, mb: 4, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button variant="contained" component="label"
            startIcon={loading === 'upload' ? <CircularProgress size={16} color="inherit" /> : <UploadFileIcon />}
            sx={{ borderRadius: 2, px: 3 }} disabled={loading === 'upload'}>
            Upload File
            <input type="file" accept=".csv,.xlsx,.xls,.ods" hidden onChange={handleUpload} />
          </Button>

          {csvData && (
            <Button variant="outlined"
              startIcon={loading === 'correct' ? <CircularProgress size={16} /> : <AutoFixHighIcon />}
              onClick={handleAutoCorrect} disabled={!!loading} sx={{ borderRadius: 2, px: 3 }}>
              {loading === 'correct' ? 'Correcting...' : 'Auto Correct'}
            </Button>
          )}

          {csvData && (
            <>
              <Button variant="contained" color="success" startIcon={<DownloadIcon />}
                endIcon={<ArrowDropDownIcon />}
                onClick={(e) => setDownloadAnchor(e.currentTarget)}
                disabled={!!loading} sx={{ borderRadius: 2, px: 3 }}>
                Download
              </Button>
              <Menu anchorEl={downloadAnchor} open={!!downloadAnchor} onClose={() => setDownloadAnchor(null)}>
                <MenuItem onClick={() => handleDownload('csv')}>📄 Download as CSV</MenuItem>
                <MenuItem onClick={() => handleDownload('xlsx')}>📊 Download as Excel (.xlsx)</MenuItem>
              </Menu>
            </>
          )}

          <Button variant="text" startIcon={<SettingsIcon />}
            onClick={() => navigate('/settings')} sx={{ ml: 'auto', borderRadius: 2 }}>
            Settings
          </Button>
        </Box>

        {/* Validation Summary */}
        {csvData && (
          <Paper sx={{ p: 3, mb: 3, borderRadius: 3 }}>
            <Typography variant="h6" fontWeight={600} mb={2}>
              {correctedData ? 'Corrected Data Preview' : 'Validation Report'}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1.5, mb: 2, flexWrap: 'wrap' }}>
              <Chip label={`${csvData.row_count} Rows`} color="primary" />
              <Chip label={`${columns.length} Columns`} />
              <Chip label={`${nullCount} Null Values`} color={nullCount > 0 ? 'warning' : 'success'} />
              <Chip label={`${spellingErrorCount} Spelling Errors`} color={spellingErrorCount > 0 ? 'error' : 'success'} />
              <Chip label={`${invalidCount} Invalid Values`} color={invalidCount > 0 ? 'error' : 'success'} />
              {correctedData && <Chip label="✓ Auto-corrected" color="success" variant="outlined" />}
            </Box>

            <Typography variant="subtitle2" color="text.secondary" mb={1}>
              Preview (first 5 rows) — 🟡 null &nbsp; 🔴 spelling/invalid error
            </Typography>
            <TableContainer sx={{ maxHeight: 320, borderRadius: 2, border: '1px solid #e0e0e0' }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    {columns.map((col) => (
                      <TableCell key={col} sx={{ fontWeight: 700, bgcolor: '#1a1a2e', color: '#fff' }}>{col}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {previewRows.map((row, i) => (
                    <TableRow key={i} hover>
                      {columns.map((col) => {
                        const val = row[col];
                        const isNull = val === '' || val === null || val === undefined;
                        const hasSpellError = !correctedData && csvData.errors?.spelling_errors?.[col]?.[i];
                        const hasInvalid = !correctedData && csvData.errors?.invalid_values?.[col]?.[i];
                        return (
                          <TableCell key={col} sx={{
                            bgcolor: isNull ? '#fff8e1' : (hasSpellError || hasInvalid) ? '#fce4ec' : 'inherit',
                            color: isNull ? '#e65100' : 'inherit',
                            fontStyle: isNull ? 'italic' : 'normal',
                          }}>
                            {isNull ? '—' : String(val)}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        )}

        {/* Invalid Values Panel */}
        {invalidRows.length > 0 && (
          <Paper sx={{ p: 3, mb: 3, borderRadius: 3, border: '1px solid #fecaca' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <WarningAmberIcon color="error" />
                <Typography variant="h6" fontWeight={600}>Invalid Values ({invalidRows.length})</Typography>
              </Box>
              <Chip label="These need manual correction" size="small" color="error" />
            </Box>
            <Divider sx={{ mb: 2 }} />
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: '#fef2f2' }}>
                    <TableCell sx={{ fontWeight: 700 }}>Row #</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Column</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Current Value</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Issue</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Suggestion</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {invalidRows.map((row, i) => (
                    <TableRow key={i} hover>
                      <TableCell>{row.row_index + 1}</TableCell>
                      <TableCell><Chip label={row.column} size="small" color="error" /></TableCell>
                      <TableCell sx={{ color: 'error.main', fontWeight: 600, maxWidth: 150 }}>
                        <Tooltip title={row.original}>
                          <Typography variant="body2" noWrap>{row.original}</Typography>
                        </Tooltip>
                      </TableCell>
                      <TableCell sx={{ color: 'warning.dark' }}>{row.issue}</TableCell>
                      <TableCell sx={{ color: 'success.main' }}>{row.suggestion}</TableCell>
                      <TableCell>
                        <Button size="small" variant="contained" color="error" startIcon={<EditIcon />}
                          onClick={() => setNullModal({ row_index: row.row_index, column: row.column, row_data: row.row_data, _isInvalid: true, suggestion: row.suggestion })}
                          sx={{ mr: 1 }}>
                          Fix
                        </Button>
                        <Button size="small" variant="text" color="inherit"
                          onClick={() => setInvalidRows((prev) => prev.filter((_, idx) => idx !== i))}>
                          Skip
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        )}

        {/* Null Values Panel */}
        {nullRows.length > 0 && (
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
              <Typography variant="h6" fontWeight={600}>Null Values to Fill ({nullRows.length})</Typography>
              <Chip label="Click Fill to enter a value" size="small" color="warning" />
            </Box>
            <Divider sx={{ mb: 2 }} />
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: '#f5f6fa' }}>
                    <TableCell sx={{ fontWeight: 700 }}>Row #</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Column</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Row Preview</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {nullRows.map((row, i) => (
                    <TableRow key={i} hover>
                      <TableCell>{row.row_index + 1}</TableCell>
                      <TableCell><Chip label={row.column} size="small" color="warning" /></TableCell>
                      <TableCell sx={{ maxWidth: 300 }}>
                        <Tooltip title={JSON.stringify(row.row_data)} placement="top">
                          <Typography variant="body2" noWrap color="text.secondary">
                            {Object.entries(row.row_data).filter(([k]) => k !== row.column).slice(0, 3).map(([k, v]) => `${k}: ${v ?? '—'}`).join(' | ')}
                          </Typography>
                        </Tooltip>
                      </TableCell>
                      <TableCell>
                        <Button size="small" variant="contained" startIcon={<EditIcon />}
                          onClick={() => setNullModal(row)} sx={{ mr: 1 }}>Fill</Button>
                        <Button size="small" variant="text" color="inherit"
                          onClick={() => setNullRows((prev) => prev.filter((_, idx) => idx !== i))}>Skip</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        )}

        {csvData && nullRows.length === 0 && invalidRows.length === 0 && (
          <Alert severity="success" sx={{ mt: 2 }}>All values are valid. You can download the file.</Alert>
        )}
      </Container>

      <NullValueModal
        open={!!nullModal}
        data={nullModal}
        onClose={() => setNullModal(null)}
        onSave={(rowIndex, column, value) => {
          if (nullModal?._isInvalid) handleInvalidSave(rowIndex, column, value);
          else handleNullSave(rowIndex, column, value);
        }}
      />
      <FeedbackModal open={showFeedback} onClose={() => setShowFeedback(false)} />
    </Box>
  );
}
