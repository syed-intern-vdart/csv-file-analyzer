import { useState } from 'react';
import api from '../services/api';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Typography, Rating, TextField, Button, Alert, Box
} from '@mui/material';

export default function FeedbackModal({ open, onClose }) {
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    if (!rating) { setError('Please select a rating'); return; }
    try {
      await api.post('/api/feedback/', { rating, review });
      setSubmitted(true);
    } catch {
      setError('Failed to submit feedback');
    }
  };

  const handleClose = () => {
    setRating(0); setReview(''); setError(''); setSubmitted(false);
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth>
      <DialogTitle fontWeight={700}>Rate Your Experience</DialogTitle>
      <DialogContent>
        {submitted ? (
          <Box sx={{ textAlign: 'center', py: 2 }}>
            <Typography variant="h6">Thank you! 🎉</Typography>
            <Typography color="text.secondary">Your feedback has been recorded.</Typography>
          </Box>
        ) : (
          <>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <Typography mb={1}>How would you rate this tool?</Typography>
            <Rating value={rating} onChange={(_, v) => setRating(v)} size="large" />
            <TextField
              fullWidth multiline rows={3} label="Write a review (optional)"
              sx={{ mt: 2 }} value={review} onChange={(e) => setReview(e.target.value)}
            />
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        {submitted ? (
          <Button onClick={handleClose} variant="contained">Close</Button>
        ) : (
          <>
            <Button onClick={handleClose}>Skip</Button>
            <Button onClick={handleSubmit} variant="contained">Submit</Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
