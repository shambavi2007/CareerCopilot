import api from './axios'

export const registerUser    = (data) => api.post('/auth/register', data)
export const loginUser       = (data) => api.post('/auth/login', data)
export const getMe           = ()     => api.get('/auth/me')
export const logoutUser      = ()     => api.post('/auth/logout')
export const updateMe        = (data) => api.patch('/auth/me', data)
export const changePassword  = (data) => api.post('/auth/change-password', data)
export const getNotificationSettings = () => api.get('/auth/users/notification-settings')
export const updateNotificationSettings = (data) => api.put('/auth/users/notification-settings', data)
