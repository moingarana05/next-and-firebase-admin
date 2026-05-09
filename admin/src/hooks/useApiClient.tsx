'use client'

import { useMemo } from 'react'
import { getDashboardAPI } from '@/services/dashboardAPI'
import { getUsersAPI, getUserByIdAPI, addUserAPI, editUserAPI, deleteUserAPI, suspendUserAPI, uploadFileAPI, resetUserPasswordAPI, changeUserPasswordAPI } from '@/services/userAPI'
import { orderAPI } from '@/services/orderAPI'
import { serviceAPI } from '@/services/serviceAPI'
import { chairAPI } from '@/services/chairAPI'

export const useApiClient = () => {
  // Create axios-like interface that routes to Firebase APIs
  const api = useMemo(() => ({
    // GET requests
    get: async (url: string) => {
      if (url === '/dashboard') {
        return getDashboardAPI()
      } else if (url === '/user') {
        return getUsersAPI()
      } else if (url.startsWith('/user/')) {
        const id = url.split('/')[2]
        return getUserByIdAPI(id)
      } else if (url === '/service-category') {
        return serviceAPI.getCategories()
      } else if (url === '/service') {
        return serviceAPI.getAll()
      } else if (url === '/chair') {
        return chairAPI.getAll()
      } else if (url === '/order/admin-queue') {
        return orderAPI.getAdminQueue()
      } else if (url === '/order/reports') {
        return orderAPI.getReports()
      }
      throw new Error(`GET ${url} not implemented`)
    },

    // POST requests
    post: async (url: string, data?: any, config?: any) => {
      if (url === '/user') {
        return addUserAPI(data)
      } else if (url === '/file-upload') {
        const file = data.get ? data.get('file') : data.file
        return uploadFileAPI(file)
      } else if (url.match(/^\/user\/[^/]+\/reset-password$/)) {
        const id = url.split('/')[2]
        return resetUserPasswordAPI(id, data)
      }
      throw new Error(`POST ${url} not implemented`)
    },

    // PUT requests
    put: async (url: string, data?: any) => {
      if (url === '/user/change-password') {
        return changeUserPasswordAPI(data)
      } else if (url.match(/^\/user\/[^/]+$/)) {
        const id = url.split('/')[2]
        return editUserAPI(id, data)
      } else if (url.match(/^\/user\/[^/]+\/suspend$/)) {
        const id = url.split('/')[2]
        return suspendUserAPI(id, data.suspend)
      }
      throw new Error(`PUT ${url} not implemented`)
    },

    // DELETE requests
    delete: async (url: string) => {
      if (url.match(/^\/user\/[^/]+$/)) {
        const id = url.split('/')[2]
        return deleteUserAPI(id)
      }
      throw new Error(`DELETE ${url} not implemented`)
    },

    // Direct API access for advanced usage
    service: serviceAPI,
    order: orderAPI,
    chair: chairAPI,
  }), [])

  return {
    api,
    status: 'authenticated',
    isLoading: false,
    isAuthenticated: true
  }
}
