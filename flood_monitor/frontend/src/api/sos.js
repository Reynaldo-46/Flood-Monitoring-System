import api from './axios';

export const getPendingSOS = () =>
  api.get('/sos/pending').then(r => r.data.data);

export const respondSOS = (id) =>
  api.patch(`/sos/${id}/respond`).then(r => r.data.data);

export const completeSOS = (id) =>
  api.patch(`/sos/${id}/complete`).then(r => r.data.data);