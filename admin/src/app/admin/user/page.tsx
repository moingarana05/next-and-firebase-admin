'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

import {
  Box,
  Button,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
  TextField,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TableSortLabel,
  MenuItem,
  Avatar
} from '@mui/material'

import { useApiClient } from '@/hooks/useApiClient'
import Notification from '@/app/admin/notification'

interface GoalData {
  goalId: string
  goalTitle: string
  completedSessions: number
}

interface User {
  _id: string
  id: string
  username: string
  email: string
  phoneNumber: string
  ssnNumber?: string
  createdAt: string

  is_suspended?: boolean
  profilePic?: string
}



// Helper function to get profile picture URL
const getProfilePictureUrl = (profilePic: string | undefined): string => {
  // Database now stores full URLs, so just return as-is
  return profilePic || ''
}

// Define the sortable columns keys
type SortKey = 'username' | 'email' | 'createdAt'

const UserPage = () => {
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [users, setUsers] = useState<User[]>([])
  const [defaultUsers, setDefaultUsers] = useState<User[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [deleteUserId, setDeleteUserId] = useState('')
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [isOpenNotification, setIsOpenNotification] = useState(false)
  const [notificationMessage, setNotificationMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: 'asc' | 'desc' } | null>(null)
  const [suspendingId, setSuspendingId] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL')
  const [imageErrors, setImageErrors] = useState<Set<string>>(new Set())

  const router = useRouter()
  const { api, isAuthenticated, isLoading: sessionLoading } = useApiClient()

  const getUsers = async () => {
    try {
      setLoading(true)
      const response = await api.get('/user')
      if (response.data?.data) {
        console.log('🔍 API Response - First 2 users:', response.data.data.slice(0, 2))
        setUsers(response.data.data)
        setDefaultUsers(response.data.data)
        setImageErrors(new Set()) // Clear image errors when reloading users
      }
    } catch (error: any) {
      console.error('Error fetching users:', error)
      setNotificationMessage(error.response?.data?.message || 'Error fetching users')
      setIsOpenNotification(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // Only fetch when session is authenticated
    if (isAuthenticated) {
      getUsers()
    }
  }, [isAuthenticated])

  // Sorting function
  const handleSort = (key: SortKey) => {
    let direction: 'asc' | 'desc' = 'asc'
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  // Apply sorting and searching
  const getFilteredSortedUsers = () => {
    let filteredUsers = defaultUsers

    // Filter first
    if (searchTerm) {
      filteredUsers = filteredUsers.filter((user) =>
        user.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }


    // Status filter
    if (statusFilter !== 'ALL') {
      const shouldBeSuspended = statusFilter === 'SUSPENDED'
      filteredUsers = filteredUsers.filter(user => Boolean(user.is_suspended) === shouldBeSuspended)
    }

    // Sort
    if (sortConfig !== null) {
      filteredUsers = [...filteredUsers].sort((a, b) => {
        if (sortConfig.key === 'createdAt') {
          const aTime = new Date(a.createdAt).getTime()
          const bTime = new Date(b.createdAt).getTime()
          return sortConfig.direction === 'asc' ? aTime - bTime : bTime - aTime
        }
        const aVal = (a[sortConfig.key] ?? '').toString().toLowerCase()
        const bVal = (b[sortConfig.key] ?? '').toString().toLowerCase()
        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1
        return 0
      })
    }

    return filteredUsers
  }

  const handleChangePage = (event: unknown, newPage: number) => {
    setPage(newPage)
  }

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(parseInt(event.target.value, 10))
    setPage(0)
  }

  const handleDeleteUserClick = (id: string) => {
    setDeleteUserId(id)
    setDeleteDialogOpen(true)
  }

  const handleDeleteUser = async () => {
    try {
      setLoading(true)
      const response = await api.delete(`/user/${deleteUserId}`)

      if (response.status === 200) {
        setNotificationMessage('Barber deleted successfully')
        setIsOpenNotification(true)
        setDeleteDialogOpen(false)

        // Optimistically remove the user from the local state instead of refetching
        setUsers(prevUsers => prevUsers.filter(u => u.id !== deleteUserId))
        setDefaultUsers(prevUsers => prevUsers.filter(u => u.id !== deleteUserId))
      } else {
        setNotificationMessage(response.data?.message || 'Error deleting user')
        setIsOpenNotification(true)
      }
    } catch (error: any) {
      console.error('Error deleting user:', error)
      setNotificationMessage(error.response?.data?.message || 'Error deleting user')
      setIsOpenNotification(true)
    } finally {
      setLoading(false)
    }
  }

  const handleToggleSuspend = async (user: User) => {
    try {
      setSuspendingId(user.id)
      const newSuspendedStatus = !user.is_suspended
      const response = await api.put(`/user/${user.id}/suspend`, { suspend: newSuspendedStatus })
      if (response.status === 200) {
        setNotificationMessage(newSuspendedStatus ? 'Barber suspended' : 'Barber unsuspended')
        setIsOpenNotification(true)

        // Optimistically update the user in the local state instead of refetching
        setUsers(prevUsers =>
          prevUsers.map(u =>
            u.id === user.id ? { ...u, is_suspended: newSuspendedStatus } : u
          )
        )
        setDefaultUsers(prevUsers =>
          prevUsers.map(u =>
            u.id === user.id ? { ...u, is_suspended: newSuspendedStatus } : u
          )
        )
      } else {
        setNotificationMessage(response.data?.message || 'Error updating user status')
        setIsOpenNotification(true)
      }
    } catch (error: any) {
      console.error('Error suspending user:', error)
      setNotificationMessage(error.response?.data?.message || 'Error suspending user')
      setIsOpenNotification(true)
    } finally {
      setSuspendingId('')
    }
  }

  const handleEditUserClick = (user: User) => {
    router.push(`/admin/user/${user.id}/edit`)
  }

  const handleSearchUser = (searchTerm: string) => {
    setSearchTerm(searchTerm)
    setPage(0) // reset to first page on search
  }

  const handleImageError = (userId: string) => {
    setImageErrors(prev => new Set(prev).add(userId))
  }

  // Get filtered and sorted users before pagination
  const filteredSortedUsers = getFilteredSortedUsers()

  return (
    <Box>
      <Box sx={{ width: '100%' }}>
        <Paper sx={{ width: '100%', mb: 2 }}>
          <Stack direction={'row'} justifyContent={'space-between'} alignItems={'center'} pl={4}>
            <Stack direction={'row'} alignItems={'center'} spacing={2}>
              <Typography variant='h4'>Barbers</Typography>
              <TextField
                variant='outlined'
                size='small'
                placeholder='Search by username or email...'
                value={searchTerm}
                onChange={e => handleSearchUser(e.target.value)}
                sx={{ width: 300 }}
              />
              <TextField
                select
                size='small'
                label='Status'
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as any)}
                sx={{ minWidth: 160 }}
              >
                <MenuItem value={'ALL'}>All</MenuItem>
                <MenuItem value={'ACTIVE'}>Active</MenuItem>
                <MenuItem value={'SUSPENDED'}>Suspended</MenuItem>
              </TextField>
              {(searchTerm || statusFilter !== 'ALL') && (
                <Button size='small' variant='outlined' color='error' onClick={() => {
                  setSearchTerm('')
                  setStatusFilter('ALL')
                }}>
                  Clear Filter <i className='ri-close-line' />
                </Button>
              )}
            </Stack>
            <Box textAlign={'right'} p={4}>
              <Button variant='contained' onClick={() => router.push('/admin/user/add')}>
                Add Barber
              </Button>
            </Box>
          </Stack>

          <TableContainer>
            <Table sx={{ minWidth: 750 }} aria-labelledby='tableTitle' size="medium">
              <TableHead>
                <TableRow>
                  <TableCell>No</TableCell>
                  <TableCell>Profile Picture</TableCell>
                  <TableCell sortDirection={sortConfig?.key === 'username' ? sortConfig.direction : false}>
                    <TableSortLabel
                      active={sortConfig?.key === 'username'}
                      direction={sortConfig?.key === 'username' ? sortConfig.direction : 'asc'}
                      onClick={() => handleSort('username')}
                    >
                      Barber Name
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sortDirection={sortConfig?.key === 'email' ? sortConfig.direction : false}>
                    <TableSortLabel
                      active={sortConfig?.key === 'email'}
                      direction={sortConfig?.key === 'email' ? sortConfig.direction : 'asc'}
                      onClick={() => handleSort('email')}
                    >
                      Email
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sortDirection={sortConfig?.key === 'createdAt' ? sortConfig.direction : false}>
                    <TableSortLabel
                      active={sortConfig?.key === 'createdAt'}
                      direction={sortConfig?.key === 'createdAt' ? sortConfig.direction : 'asc'}
                      onClick={() => handleSort('createdAt')}
                    >
                      Registered On
                    </TableSortLabel>
                  </TableCell>

                  <TableCell>Status</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(loading || sessionLoading) ? (
                  <TableRow>
                    <TableCell colSpan={8} align='center'>
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : filteredSortedUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} align='center'>
                      No barbers found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredSortedUsers
                    .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                    .map((user, index) => {
                      const profileImageUrl = getProfilePictureUrl(user.profilePic)
                      const hasImageError = imageErrors.has(user.id)
                      const shouldShowImage = profileImageUrl && !hasImageError

                      if (user.profilePic && index === 0) {
                        console.log('🖼️ First user with pic:', {
                          username: user.username,
                          dbValue: user.profilePic,
                          constructedUrl: profileImageUrl,
                          hasError: hasImageError,
                          shouldShow: shouldShowImage,
                          NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL
                        })
                      }

                      return (
                        <TableRow key={user._id}>
                          <TableCell>{page * rowsPerPage + index + 1}</TableCell>
                          <TableCell>
                            {shouldShowImage ? (
                              <Box
                                component='img'
                                src={profileImageUrl}
                                alt={`${user.username}'s profile`}
                                onError={() => handleImageError(user.id)}
                                sx={{
                                  width: 40,
                                  height: 40,
                                  borderRadius: '50%',
                                  objectFit: 'cover',
                                  border: '1px solid #e0e0e0'
                                }}
                              />
                            ) : (
                              <Avatar sx={{ width: 40, height: 40, bgcolor: '#f5f5f5', color: '#666' }}>
                                <svg
                                  xmlns='http://www.w3.org/2000/svg'
                                  width='24'
                                  height='24'
                                  viewBox='0 0 24 24'
                                  fill='none'
                                  stroke='currentColor'
                                  strokeWidth='2'
                                  strokeLinecap='round'
                                  strokeLinejoin='round'
                                >
                                  <path d='M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2' />
                                  <circle cx='12' cy='7' r='4' />
                                </svg>
                              </Avatar>
                            )}
                          </TableCell>
                          <TableCell>{user.username}</TableCell>
                          <TableCell>{user.email}</TableCell>
                          <TableCell>{new Date(user.createdAt).toLocaleDateString()}</TableCell>
                          <TableCell>{user.is_suspended ? 'Suspended' : 'Active'}</TableCell>

                          <TableCell>
                            <Stack direction='row' spacing={2}>
                              <Button variant='outlined' size='small' onClick={() => handleEditUserClick(user)}>
                                Edit
                              </Button>
                              <Button
                                variant='outlined'
                                color={user.is_suspended ? 'inherit' : 'warning'}
                                size='small'
                                onClick={() => handleToggleSuspend(user)}
                                disabled={loading || suspendingId === user.id}
                              >
                                {suspendingId === user.id ? 'Updating...' : user.is_suspended ? 'Unsuspend' : 'Suspend'}
                              </Button>
                              <Button
                                variant='outlined'
                                color='error'
                                size='small'
                                onClick={() => handleDeleteUserClick(user.id)}
                                disabled={loading}
                              >
                                Delete
                              </Button>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      )
                    })
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            rowsPerPageOptions={[5, 10, 25]}
            component='div'
            count={filteredSortedUsers.length}
            rowsPerPage={rowsPerPage}
            page={page}
            onPageChange={handleChangePage}
            onRowsPerPageChange={handleChangeRowsPerPage}
          />
        </Paper>
      </Box>

      <Dialog open={deleteDialogOpen} onClose={() => !loading && setDeleteDialogOpen(false)}>
        <DialogTitle>Delete Barber</DialogTitle>
        <DialogContent>
          <DialogContentText>Are you sure you want to delete this barber? This action cannot be undone.</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleDeleteUser} color='error' disabled={loading} autoFocus>
            {loading ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      <Notification open={isOpenNotification} onClose={() => setIsOpenNotification(false)} message={notificationMessage} />
    </Box >
  )
}

export default UserPage
