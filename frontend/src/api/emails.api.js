import api from './axios'

export const getEmails           = (filters) => api.get('/emails', { params: filters })
export const getOpportunityFeed  = ()         => api.get('/emails/opportunities')
