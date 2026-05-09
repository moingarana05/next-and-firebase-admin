'use client'

import { useState, useEffect } from 'react'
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
    TableRow,
    Typography,
    TextField,
    Grid,
    Card,
    CardContent,
    MenuItem,
    Chip,
    LinearProgress
} from '@mui/material'
import dynamic from 'next/dynamic'
import { useApiClient } from '@/hooks/useApiClient'
import Notification from '@/app/admin/notification'
import { orderAPI } from '@/services/orderAPI'
import { serviceAPI } from '@/services/serviceAPI'

// Dynamic import for ApexCharts to avoid SSR issues
const Chart = dynamic(() => import('react-apexcharts'), { ssr: false })

const ReportingPage = () => {
    const [reportData, setReportData] = useState<any>(null)
    const [barbers, setBarbers] = useState<any[]>([])
    const [services, setServices] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [filters, setFilters] = useState({
        startDate: '',
        endDate: '',
        barberId: '',
        serviceId: ''
    })
    const [notification, setNotification] = useState({ open: false, message: '' })

    const { api, isAuthenticated } = useApiClient()

    const fetchData = async () => {
        try {
            const [barberRes, serviceRes] = await Promise.all([
                api.get('/user'),
                serviceAPI.getAll()
            ])
            if (barberRes.data?.data) setBarbers(barberRes.data.data)
            if (serviceRes.data?.data) setServices(serviceRes.data.data)
        } catch (error) {
            console.error('Error fetching filter data:', error)
        }
    }

    const fetchReports = async () => {
        try {
            setLoading(true)
            const activeFilters = Object.fromEntries(
                Object.entries(filters).filter(([_, v]) => v !== '')
            )
            const res = await orderAPI.getAdminReports(activeFilters)
            if (res.data?.success) {
                setReportData(res.data.data)
            }
        } catch (error) {
            console.error('Error fetching reports:', error)
            setNotification({ open: true, message: 'Failed to fetch reports' })
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (isAuthenticated) {
            fetchData()
            fetchReports()
        }
    }, [isAuthenticated])

    useEffect(() => {
        if (isAuthenticated) {
            fetchReports()
        }
    }, [filters])

    const peakHoursOptions: any = {
        chart: { id: 'peak-hours', toolbar: { show: false } },
        xaxis: {
            categories: reportData?.peakHours.map((h: any) => `${h.hour}:00`),
            title: { text: 'Hour of Day' }
        },
        dataLabels: { enabled: false },
        stroke: { curve: 'smooth' }
    }

    const busyDaysOptions: any = {
        chart: { id: 'busy-days', toolbar: { show: false } },
        xaxis: {
            categories: reportData?.busyDays.map((d: any) => d.name),
            title: { text: 'Day of Week' }
        }
    }

    return (
        <Box>
            <Typography variant='h4' mb={4}>Business Reporting</Typography>

            <Paper sx={{ p: 4, mb: 4 }}>
                <Grid container spacing={4} alignItems='center'>
                    <Grid item xs={12} md={3}>
                        <TextField
                            type="date"
                            label="From"
                            size="small"
                            fullWidth
                            InputLabelProps={{ shrink: true }}
                            value={filters.startDate}
                            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                        />
                    </Grid>
                    <Grid item xs={12} md={3}>
                        <TextField
                            type="date"
                            label="To"
                            size="small"
                            fullWidth
                            InputLabelProps={{ shrink: true }}
                            value={filters.endDate}
                            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                        />
                    </Grid>
                    <Grid item xs={12} md={3}>
                        <TextField
                            select
                            label="Barber"
                            size="small"
                            fullWidth
                            value={filters.barberId}
                            onChange={(e) => setFilters({ ...filters, barberId: e.target.value })}
                        >
                            <MenuItem value="">All Barbers</MenuItem>
                            {barbers.map((b) => <MenuItem key={b.id} value={b.id}>{b.username}</MenuItem>)}
                        </TextField>
                    </Grid>
                    <Grid item xs={12} md={3}>
                        <TextField
                            select
                            label="Service"
                            size="small"
                            fullWidth
                            value={filters.serviceId}
                            onChange={(e) => setFilters({ ...filters, serviceId: e.target.value })}
                        >
                            <MenuItem value="">All Services</MenuItem>
                            {services.map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
                        </TextField>
                    </Grid>
                    {(filters.startDate || filters.endDate || filters.barberId || filters.serviceId) && (
                        <Grid item xs={12}>
                            <Button size='small' variant='outlined' color='error' onClick={() => setFilters({ startDate: '', endDate: '', barberId: '', serviceId: '' })}>
                                Clear Filters <i className='ri-close-line' />
                            </Button>
                        </Grid>
                    )}
                </Grid>
            </Paper>

            {loading && !reportData ? (
                <Box sx={{ width: '100%', mt: 4 }}>
                    <LinearProgress />
                    <Typography align='center' sx={{ mt: 2 }}>Loading business reports...</Typography>
                </Box>
            ) : reportData ? (
                <Grid container spacing={4}>
                    {/* Summary Cards */}
                    <Grid item xs={12} sm={6} md={3}>
                        <Card sx={{ bgcolor: 'primary.main', color: 'white' }}>
                            <CardContent>
                                <Typography variant="subtitle1" color='white'>Total Revenue</Typography>
                                <Typography variant="h4" color='white'>${reportData.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Typography>
                            </CardContent>
                        </Card>
                    </Grid>
                    <Grid item xs={12} sm={6} md={3}>
                        <Card sx={{ bgcolor: 'secondary.main', color: 'white' }}>
                            <CardContent>
                                <Typography variant="subtitle1" color='white'>Total Jobs</Typography>
                                <Typography variant="h4" color='white'>{reportData.itemCount}</Typography>
                            </CardContent>
                        </Card>
                    </Grid>
                    <Grid item xs={12} sm={6} md={3}>
                        <Card sx={{ bgcolor: 'info.main', color: 'white' }}>
                            <CardContent>
                                <Typography variant="subtitle1" color='white'>Average Order Value</Typography>
                                <Typography variant="h4" color='white'>${reportData.averageOrderValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</Typography>
                            </CardContent>
                        </Card>
                    </Grid>
                    <Grid item xs={12} sm={6} md={3}>
                        <Card sx={{ bgcolor: 'warning.main', color: 'white' }}>
                            <CardContent>
                                <Typography variant="subtitle1" color='white'>Jobs per Day</Typography>
                                <Typography variant="h4" color='white'>{reportData.jobsPerDay.toFixed(1)}</Typography>
                            </CardContent>
                        </Card>
                    </Grid>

                    {/* Charts Section */}
                    <Grid item xs={12} md={6}>
                        <Paper sx={{ p: 4, height: '100%' }}>
                            <Typography variant="h6" mb={2}>Peak Hours (Hourly Completion)</Typography>
                            <Chart
                                options={peakHoursOptions}
                                series={[{ name: 'Jobs', data: reportData.peakHours.map((h: any) => h.count) }]}
                                type="area"
                                height={300}
                            />
                        </Paper>
                    </Grid>
                    <Grid item xs={12} md={6}>
                        <Paper sx={{ p: 4, height: '100%' }}>
                            <Typography variant="h6" mb={2}>Busy Days (Day of Week)</Typography>
                            <Chart
                                options={busyDaysOptions}
                                series={[{ name: 'Jobs', data: reportData.busyDays.map((d: any) => d.count) }]}
                                type="bar"
                                height={300}
                            />
                        </Paper>
                    </Grid>

                    {/* Service Popularity */}
                    <Grid item xs={12}>
                        <Typography variant="h5" mb={2}>Service Popularity & Revenue Share</Typography>
                        <TableContainer component={Paper}>
                            <Table>
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={{ fontWeight: 'bold' }}>Service Name</TableCell>
                                        <TableCell align="center" sx={{ fontWeight: 'bold' }}>Usage Count</TableCell>
                                        <TableCell align="center" sx={{ fontWeight: 'bold' }}>Usage %</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 'bold' }}>Revenue</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 'bold' }}>Revenue Share %</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {reportData.serviceUsage.map((s: any) => (
                                        <TableRow key={s.name}>
                                            <TableCell>{s.name}</TableCell>
                                            <TableCell align="center">{s.count}</TableCell>
                                            <TableCell align="center">
                                                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                    <Box sx={{ width: '100%', mr: 1 }}>
                                                        <LinearProgress variant="determinate" value={s.usagePercent} />
                                                    </Box>
                                                    <Box sx={{ minWidth: 35 }}>
                                                        <Typography variant="body2">{s.usagePercent.toFixed(1)}%</Typography>
                                                    </Box>
                                                </Box>
                                            </TableCell>
                                            <TableCell align="right">${s.revenue.toFixed(2)}</TableCell>
                                            <TableCell align="right">{s.revenueShare.toFixed(1)}%</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Grid>

                    {/* Barber Performance */}
                    <Grid item xs={12}>
                        <Typography variant="h5" mb={2}>Barber Performance</Typography>
                        <TableContainer component={Paper}>
                            <Table>
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={{ fontWeight: 'bold' }}>Barber</TableCell>
                                        <TableCell align="center" sx={{ fontWeight: 'bold' }}>Jobs Completed</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 'bold' }}>Revenue Generated</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {reportData.barberPerformance.map((b: any) => (
                                        <TableRow key={b.name}>
                                            <TableCell>{b.name}</TableCell>
                                            <TableCell align="center">{b.count}</TableCell>
                                            <TableCell align="right">${b.revenue.toFixed(2)}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Grid>
                </Grid>
            ) : null}

            <Notification
                open={notification.open}
                onClose={() => setNotification({ ...notification, open: false })}
                message={notification.message}
            />
        </Box>
    )
}

export default ReportingPage

