import api from './axios'

export const getGmailStatus  = ()  => api.get('/gmail/status')
export const connectGmail    = ()  => api.get('/gmail/connect')
export const syncGmail       = ()  => api.post('/gmail/sync')
export const disconnectGmail = ()  => api.delete('/gmail/disconnect')
