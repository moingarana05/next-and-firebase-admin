import {
    sendVerifyEmailAPI,
    sendVerifyEmailAPIPayload,
    sendVerifyPhoneAPI,
    sendVerifyPhoneAPIPayload,
    verifyAPIPayload,
    verifyEmailAPI,
    verifyPhoneAPI,
} from '../services/authAPI'

import {
    getUserByIdAPI,
    getUsersAPI,
    updateUserProfileAPI,
    addUserAPI,
    editUserAPI,
    deleteUserAPI,
    suspendUserAPI,
} from '../services/userAPI'
import { orderAPI } from '../services/orderAPI'
import { serviceAPI } from '../services/serviceAPI'

const useAPI = async () => {
    // Firebase doesn't need complex Axios interceptors for most common tasks
    // as the SDK handles session persistence and token refresh automatically

    return {
        auth: {
            sendVerifyEmailAPI: (data: sendVerifyEmailAPIPayload) => sendVerifyEmailAPI(data),
            verifyEmailAPI: (data: verifyAPIPayload) => verifyEmailAPI(data),
            sendVerifyPhoneAPI: (data: sendVerifyPhoneAPIPayload) => sendVerifyPhoneAPI(data),
            verifyPhoneAPI: (data: verifyAPIPayload) => verifyPhoneAPI(data),
            // ... rest of auth methods should be updated as well
        },
        user: {
            update: (id: string, data: any) => updateUserProfileAPI(id, data),
            getUserById: (id: string) => getUserByIdAPI(id),
        },
        userManagement: {
            get: () => getUsersAPI(),
            add: (data: any) => addUserAPI(data),
            edit: (id: string, data: any) => editUserAPI(id, data),
            delete: (id: string) => deleteUserAPI(id),
            suspend: (id: string, suspend: boolean) => suspendUserAPI(id, suspend),
        },
        orders: orderAPI,
        services: serviceAPI
    }
}

export default useAPI
