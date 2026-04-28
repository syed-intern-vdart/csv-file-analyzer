import { useState } from 'react';
import api from '../services/api';
import {
  Box, Button, Typography, Paper, CircularProgress,
  Alert, Chip, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, LinearProgress,
  Accordion, AccordionSummary, AccordionDetails, Divider
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import WarningIcon from '@mui/icons-material/Warning';

const SEVERITY_COLOR = { High: 'error', Medium: 'warning', Low: 'info' };
const QUALITY_COLOR  = { Excellent: '#16a34a', Good: '#2563eb', Fair: '#d97706', Poor: '#dc2626' };

export default function GeminiAnalysis({ hasData }) {
  const [result, setResult]   = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const runTest = async () => {
    setError(''); setResult(null);
    setLoading(true);
    try {
      const { data } = await api.post('/api/analyze/');
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Gemini test failed. Check your API key in settings.py');
    } finally {
      setLoading(false);
    }
  };

  if (!hasData) return null;

  const summary = result?.summary;
  const issues  = result?.issues || [];
  const colStats = result?.column_stats || [];

  // Group issues by row
  const byRow = issues.reduce((acc, issue) => {
    const key = issue.row;
    if (!acc[key]) acc[key] = [];
    acc[key].push(issue);
    return acc;
  }, {});

  return (
    <Paper sx={{ p: 3, borderRadius: 3, mt: 3, border: '2px solid #e8d5ff' }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AutoAwesomeIcon sx={{ color: '#7c3aed' }} />
          <Typography variant="h6" fontWeight={700}>Gemini AI Record Testing</Typography>
          <Chip label="Auto-detects issues in every record" size="small" sx={{ bgcolor: '#f3e8ff', color: '#7c3aed' }} />
        </Box>
        <Button
          variant="contained" onClick={runTest} disabled={loading}
          startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <AutoAwesomeIcon />}
          sx={{ bgcolor: '#7c3aed', '&:hover': { bgcolor: '#6d28d9' } }}
        >
          {loading ? 'Testing Records...' : 'Run AI Test'}
        </Button>
      </Box>

      <Typography variant="body2" color="text.secondary" mb={2}>
        Gemini will test every record for invalid values, format errors, logical inconsistencies, anomalies, and more.
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {loading && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" color="text.secondary" mb={1}>Analyzing records with Gemini AI...</Typography>
          <LinearProgress sx={{ borderRadius: 2, bgcolor: '#f3e8ff', '& .MuiLinearProgress-bar': { bgcolor: '#7c3aed' } }} />
        </Box>
      )}

      {result && (
        <>
          {/* Quality Score */}
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 3, mt: 1 }}>
            <Paper sx={{ p: 2, borderRadius: 2, flex: 1, minWidth: 140, textAlign: 'center', border: '1px solid #e0e0e0' }}>
              <Typography variant="h3" fontWeight={700} sx={{ color: QUALITY_COLOR[summary?.overall_quality] || '#333' }}>
                {summary?.quality_score ?? '—'}
              </Typography>
              <Typography variant="body2" color="text.secondary">Quality Score</Typography>
              <Chip label={summary?.overall_quality || '—'} size="small"
                sx={{ mt: 0.5, bgcolor: QUALITY_COLOR[summary?.overall_quality] + '22', color: QUALITY_COLOR[summary?.overall_quality] }} />
            </Paper>
            <Paper sx={{ p: 2, borderRadius: 2, flex: 1, minWidth: 140, textAlign: 'center', border: '1px solid #e0e0e0' }}>
              <Typography variant="h3" fontWeight={700} color="error">{summary?.rows_with_issues ?? 0}</Typography>
              <Typography variant="body2" color="text.secondary">Rows with Issues</Typography>
            </Paper>
            <Paper sx={{ p: 2, borderRadius: 2, flex: 1, minWidth: 140, textAlign: 'center', border: '1px solid #e0e0e0' }}>
              <Typography variant="h3" fontWeight={700} color="warning.main">{summary?.total_issues ?? 0}</Typography>
              <Typography variant="body2" color="text.secondary">Total Issues Found</Typography>
            </Paper>
            <Paper sx={{ p: 2, borderRadius: 2, flex: 1, minWidth: 140, textAlign: 'center', border: '1px solid #e0e0e0' }}>
              <Typography variant="h3" fontWeight={700} color="success.main">
                {summary?.total_rows - (summary?.rows_with_issues ?? 0)}
              </Typography>
              <Typography variant="body2" color="text.secondary">Clean Rows</Typography>
            </Paper>
          </Box>

          {issues.length === 0 ? (
            <Alert severity="success" icon={<CheckCircleIcon />}>
              All records passed Gemini AI testing. No issues found!
            </Alert>
          ) : (
            <>
              {/* Column Stats */}
              {colStats.length > 0 && (
                <>
                  <Typography variant="subtitle1" fontWeight={600} mb={1}>Issues by Column</Typography>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 3 }}>
                    {colStats.map((c) => (
                      <Chip
                        key={c.column}
                        label={`${c.column}: ${c.issues_count} issue${c.issues_count !== 1 ? 's' : ''}`}
                        color={c.issues_count > 0 ? 'error' : 'success'}
                        variant={c.issues_count > 0 ? 'filled' : 'outlined'}
                        size="small"
                      />
                    ))}
                  </Box>
                </>
              )}

              <Divider sx={{ mb: 2 }} />

              {/* Issues per Row */}
              <Typography variant="subtitle1" fontWeight={600} mb={1}>
                Issues by Row ({Object.keys(byRow).length} rows affected)
              </Typography>

              {Object.entries(byRow).map(([row, rowIssues]) => (
                <Accordion key={row} sx={{ mb: 1, borderRadius: '8px !important', '&:before': { display: 'none' }, border: '1px solid #fecaca' }}>
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <ErrorIcon color="error" fontSize="small" />
                      <Typography fontWeight={600}>Row {row}</Typography>
                      <Chip label={`${rowIssues.length} issue${rowIssues.length > 1 ? 's' : ''}`} size="small" color="error" />
                      {rowIssues.some(i => i.severity === 'High') && <Chip label="High Severity" size="small" color="error" variant="outlined" />}
                    </Box>
                  </AccordionSummary>
                  <AccordionDetails sx={{ pt: 0 }}>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow sx={{ bgcolor: '#fef2f2' }}>
                            <TableCell sx={{ fontWeight: 700 }}>Column</TableCell>
                            <TableCell sx={{ fontWeight: 700 }}>Value</TableCell>
                            <TableCell sx={{ fontWeight: 700 }}>Issue Type</TableCell>
                            <TableCell sx={{ fontWeight: 700 }}>Severity</TableCell>
                            <TableCell sx={{ fontWeight: 700 }}>Description</TableCell>
                            <TableCell sx={{ fontWeight: 700 }}>Suggestion</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rowIssues.map((issue, i) => (
                            <TableRow key={i} hover>
                              <TableCell><Chip label={issue.column} size="small" /></TableCell>
                              <TableCell sx={{ color: 'error.main', fontWeight: 600 }}>{String(issue.value)}</TableCell>
                              <TableCell>{issue.issue_type}</TableCell>
                              <TableCell>
                                <Chip
                                  label={issue.severity}
                                  size="small"
                                  color={SEVERITY_COLOR[issue.severity] || 'default'}
                                  icon={issue.severity === 'High' ? <ErrorIcon /> : <WarningIcon />}
                                />
                              </TableCell>
                              <TableCell>{issue.description}</TableCell>
                              <TableCell sx={{ color: 'success.main' }}>{issue.suggestion}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </AccordionDetails>
                </Accordion>
              ))}
            </>
          )}
        </>
      )}
    </Paper>
  );
}
