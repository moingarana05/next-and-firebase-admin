/* eslint-disable */
"use client";
// MUI Imports
// import Grid from '@mui/material/Grid'

// Components Imports
import { useRouter } from 'next/navigation'; // Correct import for App Router

// import Table from '@views/dashboard/Table'
import { useEffect, useState } from 'react'
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import { Grid, Stack, Typography, Box } from '@mui/material'

// Component Imports
import { useApiClient } from '@/hooks/useApiClient'
import Notification from '@/app/admin/notification'



const DashboardAnalytics = () => {
  const router = useRouter(); // Correct hook for App Router
  const { api, isAuthenticated, isLoading: sessionLoading } = useApiClient()
  const [stats, setStats] = useState({
    totalCustomers: 0,
    totalServices: 0,
    totalCompletedJobs: 0,
    activeQueueCount: 0
  })
  const [loading, setLoading] = useState(false)
  const [isOpenNotification, setIsOpenNotification] = useState(false)
  const [notificationMessage, setNotificationMessage] = useState('')

  const getDashboardData = async () => {
    try {
      setLoading(true)
      const dashboardRes = await api.get('/dashboard')

      if (dashboardRes.data?.data) {
        setStats(dashboardRes.data.data)
      }
    } catch (error: any) {
      console.error('Error fetching dashboard data:', error)
      setNotificationMessage(error.response?.data?.message || 'Error fetching dashboard data')
      setIsOpenNotification(true)
    } finally {
      setLoading(false)
    }
  }



  useEffect(() => {
    // Only fetch when session is authenticated
    if (isAuthenticated) {
      getDashboardData()
    }
  }, [isAuthenticated])

  const handleRedirect = (path: string) => {
    router.push(path); // Navigate to the manage page
  }

  return (
    <Grid container spacing={6}>
      {/* Summary Cards */}
      {/* Total Customers */}
      <Grid item xs={12} sm={6} md={3}>
        <div onClick={() => handleRedirect('/admin/queue-management')} style={{ cursor: 'pointer' }}>
          <Card sx={{ width: '100%', minHeight: '120px', color: 'primary.contrastText' }}>
            <CardContent>
              <Stack direction={'row'} justifyContent={'space-between'}>
                <Typography variant='h6' color='inherit'>Customers</Typography>
                <i className="ri-group-line text-[26px]"></i>
              </Stack>
              <Typography variant='h4' color='inherit'>{loading ? '...' : stats.totalCustomers}</Typography>
              <Typography variant='caption' color='inherit'>Total Customers (Tickets)</Typography>
            </CardContent>
          </Card>
        </div>
      </Grid>

      {/* Total Services */}
      <Grid item xs={12} sm={6} md={3}>
        <div onClick={() => handleRedirect('/admin/services')} style={{ cursor: 'pointer' }}>
          <Card sx={{ width: '100%', minHeight: '120px', color: 'secondary.contrastText' }}>
            <CardContent>
              <Stack direction={'row'} justifyContent={'space-between'}>
                <Typography variant='h6' color='inherit'>Services</Typography>
                <i className="ri-list-settings-line text-[26px]"></i>
              </Stack>
              <Typography variant='h4' color='inherit'>{loading ? '...' : stats.totalServices}</Typography>
              <Typography variant='caption' color='inherit'>Active Services</Typography>
            </CardContent>
          </Card>
        </div>
      </Grid>

      {/* Total Completed Jobs */}
      <Grid item xs={12} sm={6} md={3}>
        <div onClick={() => handleRedirect('/admin/reporting')} style={{ cursor: 'pointer' }}>
          <Card sx={{ width: '100%', minHeight: '120px', color: 'success.contrastText' }}>
            <CardContent>
              <Stack direction={'row'} justifyContent={'space-between'}>
                <Typography variant='h6' color='inherit'>Completed</Typography>
                <i className="ri-checkbox-circle-line text-[26px]"></i>
              </Stack>
              <Typography variant='h4' color='inherit'>{loading ? '...' : stats.totalCompletedJobs}</Typography>
              <Typography variant='caption' color='inherit'>Total Completed Jobs</Typography>
            </CardContent>
          </Card>
        </div>
      </Grid>

      {/* Active Queue Count */}
      <Grid item xs={12} sm={6} md={3}>
        <div onClick={() => handleRedirect('/admin/queue-management')} style={{ cursor: 'pointer' }}>
          <Card sx={{ width: '100%', minHeight: '120px', color: 'warning.contrastText' }}>
            <CardContent>
              <Stack direction={'row'} justifyContent={'space-between'}>
                <Typography variant='h6' color='inherit'>Active Queue</Typography>
                <i className="ri-time-line text-[26px]"></i>
              </Stack>
              <Typography variant='h4' color='inherit'>{loading ? '...' : stats.activeQueueCount}</Typography>
              <Typography variant='caption' color='inherit'>Waiting + In Progress</Typography>
            </CardContent>
          </Card>
        </div>
      </Grid>





      <Notification open={isOpenNotification} onClose={() => setIsOpenNotification(false)} message={notificationMessage} />
    </Grid>
  )
}

export default DashboardAnalytics
