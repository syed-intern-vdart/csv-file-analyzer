import { useState, useEffect } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Typography, TextField, Button, Box, Chip, Divider, Alert
} from '@mui/material';

export default function NullValueModal({ open, data, onClose, onSave }) {
  const [value, setValue] = useState('');

  useEffect(() => {
    // Pre-fill with suggestion if fixing an invalid value
    if (data?._isInvalid && data?.suggestion) {
      const match = data.suggestion.match(/e\.g\.\s*([^\s,)]+)/i);
      setValue(match ? match[1] : '');
    } else {
      setValue('');
    }
  }, [data]);

  if (!data) return null;

  const { row_index, column, row_data, _isInvalid, suggestion, issue } = data;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle fontWeight={700}>
        {_isInvalid ? `Fix Invalid Value — Row ${row_index + 1}` : `Fill Missing Value — Row ${row_index + 1}`}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <Typography variant="subtitle2" color="text.secondary">Column:</Typography>
          <Chip label={column} size="small" color={_isInvalid ? 'error' : 'warning'} />
        </Box>

        {_isInvalid && issue && (
          <Alert severity="error" sx={{ mb: 2 }}>{issue}</Alert>
        )}
        {_isInvalid && suggestion && (
          <Alert severity="info" sx={{ mb: 2 }}>💡 {suggestion}</Alert>
        )}

        <Divider sx={{ my: 2 }} />

        <Typography variant="subtitle2" mb={1}>Full Row Data:</Typography>
        <Box sx={{ bgcolor: '#f5f6fa', borderRadius: 2, p: 2, mb: 2 }}>
          {Object.entries(row_data || {}).map(([k, v]) => (
            <Box key={k} sx={{ display: 'flex', gap: 1, mb: 0.5 }}>
              <Typography variant="body2" fontWeight={600} sx={{ minWidth: 120 }}>{k}:</Typography>
              <Typography variant="body2" color={(!v && v !== 0) ? 'error' : 'text.primary'}>
                {(!v && v !== 0) ? '(empty)' : String(v)}
              </Typography>
            </Box>
          ))}
        </Box>

        <TextField
          fullWidth
          label={`Enter correct value for "${column}"`}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Skip</Button>
        <Button variant="contained" color={_isInvalid ? 'error' : 'primary'}
          disabled={!value.trim()}
          onClick={() => { onSave(row_index, column, value); setValue(''); }}>
          {_isInvalid ? 'Fix Value' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
