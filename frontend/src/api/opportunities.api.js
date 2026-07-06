import api from './axios'

export const getOpportunities  = (filters) => api.get('/opportunities', { params: filters })
export const getOpportunity    = (id)       => api.get(`/opportunities/${id}`)
export const updateOpportunity = (id, data) => api.patch(`/opportunities/${id}`, data)
export const deleteOpportunity = (id)       => api.delete(`/opportunities/${id}`)
export const getStats          = ()         => api.get('/opportunities/stats/summary')
